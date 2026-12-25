async (page) => {
  await page.setViewportSize({ width: 1200, height: 600 });
  await page.evaluate(async () => {
    const playerMod = await import("/src/game/playerSpriteHD.ts");
    const {
      getWingSpriteSheetImage,
      WING_SPRITE_SHEET_CONFIG,
      DRAGON_BONE_WINGS_SPRITE_FRAMES
    } = playerMod;

    const imgAsset = getWingSpriteSheetImage(410);
    await new Promise((res) => {
      if (imgAsset.complete && imgAsset.naturalWidth > 0) return res();
      imgAsset.onload = res;
    });

    const origImg = new Image();
    origImg.src = ".player-original-crop.png";
    await new Promise((res) => { origImg.onload = res; });

    const c = document.createElement("canvas");
    c.id = "compare-wings";
    c.width = 1100;
    c.height = 500;
    c.style.position = "fixed";
    c.style.top = "0";
    c.style.left = "0";
    c.style.zIndex = "999999";
    c.style.background = "#0f172a";
    document.body.appendChild(c);

    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(origImg, 20, 40);

    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 14px monospace";
    ctx.fillText("ORIGINAL IN-GAME SCREENSHOT", 20, 25);

    const frame = DRAGON_BONE_WINGS_SPRITE_FRAMES[1];
    const lCanvas = document.createElement("canvas");
    lCanvas.width = frame.left.sw;
    lCanvas.height = frame.left.sh;
    const lctx = lCanvas.getContext("2d");
    lctx.drawImage(imgAsset, frame.left.sx, frame.left.sy, frame.left.sw, frame.left.sh, 0, 0, frame.left.sw, frame.left.sh);

    const rCanvas = document.createElement("canvas");
    rCanvas.width = frame.right.sw;
    rCanvas.height = frame.right.sh;
    const rctx = rCanvas.getContext("2d");
    rctx.drawImage(imgAsset, frame.right.sx, frame.right.sy, frame.right.sw, frame.right.sh, 0, 0, frame.right.sw, frame.right.sh);

    function scrubWhite(cv) {
      const xctx = cv.getContext("2d");
      const d = xctx.getImageData(0, 0, cv.width, cv.height);
      const data = d.data;
      const visited = new Uint8Array(cv.width * cv.height);
      const qx = new Int32Array(cv.width * cv.height);
      const qy = new Int32Array(cv.width * cv.height);
      let head = 0, tail = 0;
      function isM(p) {
        const i = p * 4;
        return data[i] >= 240 && data[i+1] >= 240 && data[i+2] >= 240;
      }
      function push(x, y) {
        const p = y * cv.width + x;
        if (visited[p] || !isM(p)) return;
        visited[p] = 1;
        qx[tail] = x;
        qy[tail] = y;
        tail++;
      }
      for (let x = 0; x < cv.width; x++) { push(x, 0); push(x, cv.height - 1); }
      for (let y = 0; y < cv.height; y++) { push(0, y); push(cv.width - 1, y); }
      while (head < tail) {
        const x = qx[head];
        const y = qy[head];
        head++;
        const p = y * cv.width + x;
        const i = p * 4;
        data[i+3] = 0;
        if (x > 0) push(x - 1, y);
        if (x + 1 < cv.width) push(x + 1, y);
        if (y > 0) push(x, y - 1);
        if (y + 1 < cv.height) push(x, y + 1);
      }
      xctx.putImageData(d, 0, 0);
    }
    scrubWhite(lCanvas);
    scrubWhite(rCanvas);

    const scales = [0.38, 0.40, 0.42];
    scales.forEach((s, idx) => {
      const ox = 420 + idx * 220;
      ctx.fillText("Sprite Sheet scaled " + s, ox, 25);

      const targetLW = Math.round(frame.left.sw * s);
      const targetLH = Math.round(frame.left.sh * s);
      const targetRW = Math.round(frame.right.sw * s);
      const targetRH = Math.round(frame.right.sh * s);

      ctx.drawImage(lCanvas, ox, 100, targetLW, targetLH);
      ctx.drawImage(rCanvas, ox + targetLW - 20, 100, targetRW, targetRH);
    });
  });
  await page.locator("#compare-wings").screenshot({ path: ".test-compare-wings.png" });
};
