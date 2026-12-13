// Instant live video: the same WebRTC method Home Assistant's own page uses.
// Video goes (nearly) straight from the camera to the screen, so there is no
// waiting for video segments to be built, like there is with HLS.
//
// Returns { ready, stop }. `ready` resolves when the first picture is showing
// and rejects if it can't be done (the viewer then falls back to HLS).
export function startWebRtc(api, entityId, video, { timeout = 8000, onLost } = {}) {
  let pc;
  let unsubscribe;
  let stopped = false;
  let playing = false;
  let timer;
  let dropTimer;
  let sessionId;
  const waiting = []; // our network candidates, until HA gives us a session id
  let remoteQueue = Promise.resolve(); // keeps HA's messages in order
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve, reject) => {
    resolveReady = resolve;
    rejectReady = reject;
  });

  const onPicture = () => {
    if (stopped || playing) return;
    playing = true;
    clearTimeout(timer);
    resolveReady();
  };

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    clearTimeout(dropTimer);
    video.removeEventListener('loadeddata', onPicture);
    video.removeEventListener('playing', onPicture);
    video.srcObject = null;
    pc?.close();
    unsubscribe?.then((unsub) => unsub()).catch(() => {});
  }

  function fail(message, extra = {}) {
    if (stopped) return;
    const wasPlaying = playing;
    stop();
    if (wasPlaying) onLost?.();
    else rejectReady(Object.assign(new Error(message), extra));
  }

  const sendCandidate = (candidate) =>
    api
      .send({ type: 'camera/webrtc/candidate', entity_id: entityId, session_id: sessionId, candidate })
      .catch(() => {});

  async function handle(event) {
    if (stopped) return;
    if (event.type === 'session') {
      sessionId = event.session_id;
      waiting.splice(0).forEach(sendCandidate);
    } else if (event.type === 'answer') {
      await pc.setRemoteDescription({ type: 'answer', sdp: event.answer });
    } else if (event.type === 'candidate') {
      const c = event.candidate;
      // The browser needs one of these two; HA doesn't always send either.
      await pc.addIceCandidate(c.sdpMid || c.sdpMLineIndex != null ? c : { candidate: c.candidate, sdpMid: '0' });
    } else if (event.type === 'error') {
      fail(event.message || 'The camera refused the connection.');
    }
  }

  (async () => {
    if (!api.subscribe || typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not available here.');
    }
    timer = setTimeout(() => fail('The camera took too long to answer.', { timedOut: true }), timeout);
    const client = await api.send({ type: 'camera/webrtc/get_client_config', entity_id: entityId });
    if (stopped) return;

    pc = new RTCPeerConnection(client?.configuration);
    if (client?.dataChannel) pc.createDataChannel(client.dataChannel);
    pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.addTransceiver('video', { direction: 'recvonly' });

    const stream = new MediaStream();
    pc.ontrack = (e) => {
      stream.addTrack(e.track);
      if (video.srcObject !== stream) video.srcObject = stream;
      video.play().catch(() => {});
    };
    pc.onicecandidate = (e) => {
      if (!e.candidate?.candidate) return;
      if (sessionId) sendCandidate(e.candidate.toJSON());
      else waiting.push(e.candidate.toJSON());
    };
    pc.oniceconnectionstatechange = () => {
      clearTimeout(dropTimer);
      if (pc.iceConnectionState === 'failed') fail('No network path to the camera.');
      // "disconnected" often recovers by itself, so give it a few seconds
      if (pc.iceConnectionState === 'disconnected') dropTimer = setTimeout(() => fail('The connection dropped.'), 5000);
    };
    video.addEventListener('loadeddata', onPicture);
    video.addEventListener('playing', onPicture);

    const offer = await pc.createOffer();
    if (stopped) return;
    await pc.setLocalDescription(offer);
    if (stopped) return;

    unsubscribe = api.subscribe(
      (event) => {
        remoteQueue = remoteQueue.then(() => handle(event)).catch((err) => fail(err.message));
      },
      { type: 'camera/webrtc/offer', entity_id: entityId, offer: offer.sdp },
    );
    unsubscribe.catch((err) => fail(err?.message || 'WebRTC is not supported by this camera.'));
  })().catch((err) => fail(err?.message || 'WebRTC failed.'));

  return { ready, stop };
}
