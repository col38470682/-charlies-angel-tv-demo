export function ouvrirMaquillage(picker, controls, say) {
  const composer = choixMaquillage(catalogue, mesh, assets, picker, controls, say);
  const {initDetector} = creerDetecteur();

  function processeur() {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', {alpha:false});
    const yeux = document.createElement('canvas');
    let frame, video, detector, lastTime, lastDetection, points;
    let renderFailure = false;
    const processor = {
      name:'Maquillage du direct',
      async init({track, element}) {
        detector = await initDetector();
        video = element;
        video.muted = video.playsInline = true;
        video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
        document.body.append(video);
        const {width=640,height=480} = track.getSettings();
        const ratio = Math.min(1, 1280 / Math.max(width,height));
        canvas.width = Math.round(width*ratio);
        canvas.height = Math.round(height*ratio);
        try {
          processor.processedTrack = canvas.captureStream(30).getVideoTracks()[0];
          if (!processor.processedTrack) throw new Error('Flux vidéo indisponible.');
          lastTime = -1;
          lastDetection = -Infinity;
          frame = requestAnimationFrame(draw);
        } catch(error) {
          await processor.destroy();
          throw error;
        }
      },
      async restart(options) {
        await processor.destroy();
        await processor.init(options);
      },
      async destroy() {
        cancelAnimationFrame(frame);
        points = undefined;
        video?.remove();
        video = undefined;
        processor.processedTrack?.stop();
        processor.processedTrack = undefined;
      }
    };

    function draw(now) {
      if (!video) return;
      frame = requestAnimationFrame(draw);
      if (video.readyState < 2 || video.currentTime === lastTime) return;
      lastTime = video.currentTime;
      const layers = composer.layers();
      try {
        if (!layers.length) points = undefined;
        else if (now - lastDetection >= 40) {
          points = detector.detectForVideo(video, now).faceLandmarks[0];
          lastDetection = now;
        }
        dessinerCadre(ctx, video, points, mesh, layers, {yeux});
        renderFailure = false;
      } catch {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (!renderFailure) say('Le suivi du maquillage a été interrompu.');
        renderFailure = true;
      }
    }

    return processor;
  }

  return async track => {
    const processor = processeur();
    const original = track.mediaStreamTrack;
    try {
      await track.setProcessor(processor);
      if (original.readyState === 'ended') await track.stopProcessor();
    } catch(error) {
      if (track.getProcessor() === processor) await track.stopProcessor().catch(() => {});
      await processor.destroy();
      throw error;
    }
  };
}
