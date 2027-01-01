export function normalizeAtlasText(text) {
  if (typeof text !== 'string') return text;
  const lines = text.split(/\r?\n/).map(line => line.trim());
  const cleaned = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length === 0) continue;
    if (cleaned.length > 0 && line.match(/\.(png|jpg|jpeg|webp)$/i)) {
      cleaned.push('');
    }
    cleaned.push(line);
  }
  return cleaned.join('\n');
}

export function parseAtlasDeclaredSizes(atlasText) {
  const sizes = new Map();
  const lines = atlasText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line.match(/\.(png|jpg|jpeg|webp)$/i)) continue;
    const pageName = line;
    for (let j = i + 1; j < lines.length; j++) {
      const entry = lines[j].trim();
      if (!entry || (!entry.includes(':') && entry.match(/\.(png|jpg|jpeg|webp)$/i))) break;
      const sizeMatch = entry.match(/^size\s*:\s*(\d+)\s*,\s*(\d+)/);
      if (sizeMatch) {
        sizes.set(pageName, { width: parseInt(sizeMatch[1]), height: parseInt(sizeMatch[2]) });
        break;
      }
    }
  }
  return sizes;
}

const PMA_PROBE_STRIDE = 2;
const PMA_PROBE_TOLERANCE = 16;
const PMA_PROBE_MIN_SAMPLES = 2048;
const PMA_PROBE_RATIO = 0.05;

export function detectStraightAlphaImage(image) {
  if (!image?.width || !image?.height) return null;
  let pixels;
  try {
    const canvas = createCanvas(image.width, image.height);
    const ctx2d = canvas.getContext('2d', { willReadFrequently: true });
    ctx2d.drawImage(image, 0, 0);
    pixels = ctx2d.getImageData(0, 0, image.width, image.height).data;
  } catch (e) {
    console.warn('[SpineCommon] alpha mode probe failed:', e);
    return null;
  }
  const rowStep = image.width * 4 * PMA_PROBE_STRIDE;
  const colStep = 4 * PMA_PROBE_STRIDE;
  let samples = 0;
  let brighterThanAlpha = 0;
  for (let row = 0; row < pixels.length; row += rowStep) {
    const end = row + image.width * 4;
    for (let i = row; i < end; i += colStep) {
      const a = pixels[i + 3];
      if (a === 0 || a === 255) continue;
      samples++;
      if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > a + PMA_PROBE_TOLERANCE) brighterThanAlpha++;
    }
  }
  if (samples < PMA_PROBE_MIN_SAMPLES) return null;
  return brighterThanAlpha / samples >= PMA_PROBE_RATIO;
}

export function detectAtlasAlphaMode(atlases) {
  let sawPremultiplied = false;
  for (const atlas of atlases) {
    for (const page of atlas?.pages || []) {
      let image = null;
      try {
        image = page.texture?.getImage?.();
      } catch (e) {
        image = null;
      }
      if (!image) continue;
      if (!('__spive2dStraightAlpha' in image)) {
        try {
          image.__spive2dStraightAlpha = detectStraightAlphaImage(image);
        } catch (e) {
          continue;
        }
      }
      const straight = image.__spive2dStraightAlpha;
      if (straight === true) return 'unpack';
      if (straight === false) sawPremultiplied = true;
    }
  }
  return sawPremultiplied ? 'pma' : null;
}

export function hasMismatchedBitmapAlpha(atlases, alphaMode) {
  const premultiply = alphaMode === 'unpack';
  return atlases.some(atlas => (atlas?.pages || []).some(page => {
    let image = null;
    try {
      image = page.texture?.getImage?.();
    } catch (e) {
      return false;
    }
    return typeof image?.__spive2dPremultiplied === 'boolean' && image.__spive2dPremultiplied !== premultiply;
  }));
}

async function rebakeBitmapAlpha(texture, premultiply) {
  const image = texture.getImage?.();
  if (typeof image?.__spive2dPremultiplied !== 'boolean' || image.__spive2dPremultiplied === premultiply) return;
  try {
    const converted = await createImageBitmap(image, { premultiplyAlpha: premultiply ? 'premultiply' : 'none' });
    /** @type {any} */ (converted).__spive2dPremultiplied = premultiply;
    texture._image = converted;
    image.close?.();
  } catch (e) {
    console.warn('[SpineCommon] bitmap alpha conversion failed:', e);
  }
}

export async function reuploadAtlasTextures(gl, atlases, alphaMode) {
  const premultiplyOnUpload = alphaMode === 'unpack';
  const textures = atlases.flatMap(atlas => (atlas?.pages || []).map(page => page.texture)).filter(Boolean);
  await Promise.all(textures.map(texture => rebakeBitmapAlpha(texture, premultiplyOnUpload)));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplyOnUpload);
  for (const atlas of atlases) {
    for (const page of atlas?.pages || []) {
      const texture = page.texture;
      if (typeof texture?.update !== 'function') continue;
      if ('pma' in texture) texture.pma = alphaMode === 'pma';
      try {
        texture.update(texture.useMipMaps === true);
      } catch (e) {
        console.warn('[SpineCommon] texture re-upload failed for', page.name, e);
      }
    }
  }
}

export function supportsNonPremultipliedRendering(spine) {
  const blendModes = spine?.PolygonBatcher?.blendModesGL;
  if (!Array.isArray(blendModes) || blendModes.length === 0) return true;
  return 'srcRgb' in blendModes[0];
}

export function resolveAlphaMode(spine, alphaMode) {
  if (alphaMode !== 'npm') return alphaMode;
  return supportsNonPremultipliedRendering(spine) ? 'npm' : 'unpack';
}

export function applyTextureAlphaMode(assetManager, alphaMode) {
  if (!assetManager || !('texturePmaInfo' in assetManager)) return;
  const textureLoader = assetManager.textureLoader;
  if (typeof textureLoader !== 'function') return;
  const pma = alphaMode === 'pma';
  assetManager.textureLoader = (image) => textureLoader(image, pma);
}

const GLOW_ALPHA_NOISE_FLOOR = 13;

function isGlowBlendMode(spine, blendMode) {
  const modes = spine?.BlendMode;
  if (!modes || blendMode === undefined || blendMode === null) return false;
  return blendMode === modes.Additive || blendMode === modes.Screen;
}

function collectGlowRegions(spine, skeletonData) {
  const glow = new Set();
  const plain = new Set();
  const plainAttachments = [];
  for (const skin of skeletonData?.skins || []) {
    if (typeof skin?.getAttachments !== 'function') continue;
    for (const entry of skin.getAttachments()) {
      const attachment = entry?.attachment;
      const region = attachment?.region;
      if (!region?.page) continue;
      const slotData = skeletonData.slots?.[entry.slotIndex];
      if (!slotData) continue;
      if (isGlowBlendMode(spine, slotData.blendMode)) {
        glow.add(region);
      } else {
        plain.add(region);
        plainAttachments.push(attachment);
      }
    }
  }
  for (const region of plain) glow.delete(region);
  return { glow, plainAttachments };
}

function getRegionPageRect(region) {
  const rotated = region.degrees === 90 || region.rotate === true;
  return {
    x: region.x,
    y: region.y,
    width: rotated ? region.height : region.width,
    height: rotated ? region.width : region.height
  };
}

function fillMaskRect(mask, width, height, rect) {
  const x0 = Math.max(0, rect.x);
  const y0 = Math.max(0, rect.y);
  const x1 = Math.min(width, rect.x + rect.width);
  const y1 = Math.min(height, rect.y + rect.height);
  for (let y = y0; y < y1; y++) mask.fill(1, y * width + x0, y * width + x1);
}

function fillMaskTriangle(mask, width, height, x0, y0, x1, y1, x2, y2) {
  const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxX = Math.min(width - 1, Math.ceil(Math.max(x0, x1, x2)));
  const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxY = Math.min(height - 1, Math.ceil(Math.max(y0, y1, y2)));
  if (maxX < minX || maxY < minY) return;
  const det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (det === 0) return;
  for (let y = minY; y <= maxY; y++) {
    const row = y * width;
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const w0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / det;
      if (w0 < 0) continue;
      const w1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / det;
      if (w1 < 0 || w0 + w1 > 1) continue;
      mask[row + x] = 1;
    }
  }
}

function buildPageCoverage(page, plainAttachments) {
  const width = page.width;
  const height = page.height;
  if (!(width > 0 && height > 0)) return null;
  let mask = null;
  for (const attachment of plainAttachments) {
    if (attachment.region?.page !== page) continue;
    if (!mask) mask = new Uint8Array(width * height);
    const uvs = attachment.uvs;
    const triangles = attachment.triangles;
    if (uvs && triangles) {
      for (let i = 0; i < triangles.length; i += 3) {
        const a = triangles[i] * 2;
        const b = triangles[i + 1] * 2;
        const c = triangles[i + 2] * 2;
        fillMaskTriangle(mask, width, height,
          uvs[a] * width, uvs[a + 1] * height,
          uvs[b] * width, uvs[b + 1] * height,
          uvs[c] * width, uvs[c + 1] * height);
      }
    } else {
      fillMaskRect(mask, width, height, getRegionPageRect(attachment.region));
    }
  }
  return mask;
}

function isCovered(coverage, width, height, x, y) {
  const x0 = Math.max(0, x - 1);
  const y0 = Math.max(0, y - 1);
  const x1 = Math.min(width - 1, x + 1);
  const y1 = Math.min(height - 1, y + 1);
  for (let cy = y0; cy <= y1; cy++) {
    const row = cy * width;
    for (let cx = x0; cx <= x1; cx++) {
      if (coverage[row + cx]) return true;
    }
  }
  return false;
}

function buildGuardMask(rect, coverage, width, height) {
  if (!coverage) return null;
  let mask = null;
  for (let y = 0; y < rect.height; y++) {
    for (let x = 0; x < rect.width; x++) {
      if (!isCovered(coverage, width, height, rect.x + x, rect.y + y)) continue;
      if (!mask) mask = new Uint8Array(rect.width * rect.height);
      mask[y * rect.width + x] = 1;
    }
  }
  return mask;
}

function rewriteGlowAlpha(data, premultiply, guard) {
  let changed = false;
  for (let i = 0, pixel = 0; i < data.length; i += 4, pixel++) {
    const a = data[i + 3];
    if (a === 0) continue;
    let r = data[i], g = data[i + 1], b = data[i + 2];
    if (premultiply) {
      r = Math.round(r * a / 255);
      g = Math.round(g * a / 255);
      b = Math.round(b * a / 255);
      data[i] = r; data[i + 1] = g; data[i + 2] = b;
      changed = true;
    }
    if (guard && guard[pixel]) continue;
    const light = Math.max(r, g, b);
    if (light <= GLOW_ALPHA_NOISE_FLOOR) {
      data[i] = 0; data[i + 1] = 0; data[i + 2] = 0; data[i + 3] = 0;
      changed = true;
    } else if (light < a) {
      data[i + 3] = light;
      changed = true;
    }
  }
  return changed;
}

export function neutralizeGlowTextureAlpha(spine, gl, skeletonData, alphaMode) {
  if (!gl || !skeletonData || alphaMode === 'npm') return;
  const { glow, plainAttachments } = collectGlowRegions(spine, skeletonData);
  const byPage = new Map();
  for (const region of glow) {
    if (region.__spive2d_glowAlpha || !region.page.texture) continue;
    if (!byPage.has(region.page)) byPage.set(region.page, []);
    byPage.get(region.page).push(region);
  }
  const premultiplyOnUpload = alphaMode === 'unpack';
  for (const [page, regions] of byPage) {
    const texture = page.texture;
    let ctx2d = null;
    let image = null;
    try {
      image = texture.getImage?.();
      if (!image || image.width !== page.width || image.height !== page.height) continue;
      const canvas = createCanvas(image.width, image.height);
      ctx2d = canvas.getContext('2d', { willReadFrequently: true });
      ctx2d.drawImage(image, 0, 0);
    } catch (e) {
      console.warn('[SpineCommon] glow alpha pass skipped for', page.name, e);
      continue;
    }
    const coverage = buildPageCoverage(page, plainAttachments);
    texture.bind();
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try {
      for (const region of regions) {
        const rect = getRegionPageRect(region);
        if (!(rect.width > 0 && rect.height > 0)) continue;
        if (rect.x < 0 || rect.y < 0 ||
          rect.x + rect.width > image.width || rect.y + rect.height > image.height) continue;
        region.__spive2d_glowAlpha = true;
        const pixels = ctx2d.getImageData(rect.x, rect.y, rect.width, rect.height);
        const guard = buildGuardMask(rect, coverage, image.width, image.height);
        if (!rewriteGlowAlpha(pixels.data, premultiplyOnUpload, guard)) continue;
        gl.texSubImage2D(gl.TEXTURE_2D, 0, rect.x, rect.y, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }
    } catch (e) {
      console.warn('[SpineCommon] glow alpha pass failed for', page.name, e);
    } finally {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplyOnUpload);
    }
  }
}

export function setupAtlas(atlas) {
  if (!atlas || !atlas.regions || atlas.__spive2d_setup) return;
  atlas.__spive2d_setup = true;
  atlas.regions.forEach((region) => {
    if (region.name) region.name = region.name.trim();
  });
  const originalFindRegion = atlas.findRegion;
  atlas.findRegion = function (name) {
    let region = originalFindRegion.call(this, name);
    if (!region && name) {
      region = originalFindRegion.call(this, name.trim());
    }
    return region;
  };
}

export function updateAtlasRegions(atlas, resizedPages) {
  if (!atlas.regions) return;
  for (const region of atlas.regions) {
    if (!resizedPages.has(region.page)) continue;
    const pw = region.page.width;
    const ph = region.page.height;
    region.u = region.x / pw;
    region.v = region.y / ph;
    const isRotated = region.degrees === 90 || region.rotate === true;
    if (isRotated) {
      region.u2 = (region.x + region.height) / pw;
      region.v2 = (region.y + region.width) / ph;
    } else {
      region.u2 = (region.x + region.width) / pw;
      region.v2 = (region.y + region.height) / ph;
    }
  }
}

export const MASK_UNIFORM = {
  SAMPLER: 'u_mask',
  CHANNEL: 'u_maskChannel',
  PARAMS: 'u_maskParams',
  RECT: 'u_maskRect'
};

export function createMaskShader(spine, ctx) {
  const S = spine.Shader;
  const vs = `
attribute vec4 ${S.POSITION};
attribute vec4 ${S.COLOR};
attribute vec4 ${S.COLOR2};
attribute vec2 ${S.TEXCOORDS};
uniform mat4 ${S.MVP_MATRIX};
uniform vec4 ${MASK_UNIFORM.RECT};
varying vec4 v_light;
varying vec4 v_dark;
varying vec2 v_texCoords;
varying vec2 v_maskCoords;

void main () {
	v_light = ${S.COLOR};
	v_dark = ${S.COLOR2};
	v_texCoords = ${S.TEXCOORDS};
	v_maskCoords = vec2(
		(${S.POSITION}.x - ${MASK_UNIFORM.RECT}.x) * ${MASK_UNIFORM.RECT}.z,
		1.0 - (${S.POSITION}.y - ${MASK_UNIFORM.RECT}.y) * ${MASK_UNIFORM.RECT}.w);
	gl_Position = ${S.MVP_MATRIX} * ${S.POSITION};
}
`;
  const fs = `
#ifdef GL_ES
	#define LOWP lowp
	precision mediump float;
#else
	#define LOWP
#endif
varying LOWP vec4 v_light;
varying LOWP vec4 v_dark;
varying vec2 v_texCoords;
varying vec2 v_maskCoords;
uniform sampler2D ${S.SAMPLER};
uniform sampler2D ${MASK_UNIFORM.SAMPLER};
uniform vec4 ${MASK_UNIFORM.CHANNEL};
uniform vec4 ${MASK_UNIFORM.PARAMS};

void main () {
	vec4 texColor = texture2D(${S.SAMPLER}, v_texCoords);
	gl_FragColor.a = texColor.a * v_light.a;
	gl_FragColor.rgb = ((texColor.a - 1.0) * v_dark.a + 1.0 - texColor.rgb) * v_dark.rgb + texColor.rgb * v_light.rgb;
	if (${MASK_UNIFORM.PARAMS}.x > 0.5) {
		bool designSpace = ${MASK_UNIFORM.PARAMS}.x < 1.5;
		vec2 maskCoords = designSpace ? v_maskCoords : v_texCoords;
		float coverage = dot(texture2D(${MASK_UNIFORM.SAMPLER}, maskCoords), ${MASK_UNIFORM.CHANNEL});
		if (designSpace) {
			coverage *= step(0.0, maskCoords.x) * step(maskCoords.x, 1.0)
				* step(0.0, maskCoords.y) * step(maskCoords.y, 1.0);
		}
		gl_FragColor.a *= coverage;
		gl_FragColor.rgb *= mix(1.0, coverage, ${MASK_UNIFORM.PARAMS}.y);
	}
}
`;
  try {
    return new S(ctx, vs, fs);
  } catch (e) {
    console.warn('[SpineCommon] mask shader unavailable, falling back to the stock shader:', e);
    return null;
  }
}

export function createCanvas(width, height) {
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  throw new Error('No canvas implementation available');
}

export function toSpineAssetUrl(url) {
  if (typeof url !== 'string' || /^(https?:|data:|blob:)/i.test(url)) return url;
  const convert = globalThis.__TAURI__?.core?.convertFileSrc;
  return typeof convert === 'function' ? convert(url) : url;
}

export function setupSpineAssetManager(assetManager, spine, gl, onFallback, prefetched = null, onText = null) {
  const target = assetManager.downloader || assetManager;
  const takePrefetched = (url) => {
    if (!prefetched?.data || prefetched.path !== url) return null;
    const { data } = prefetched;
    prefetched = null;
    return data;
  };
  const originalDownloadText = target.downloadText.bind(target);
  target.downloadText = (url, success, error) => {
    const cached = takePrefetched(url);
    if (cached) {
      Promise.resolve().then(() => success?.(new TextDecoder().decode(cached)));
      return;
    }
    const isAtlas = typeof url === 'string' && /\.(atlas|txt)$/.test(url.split(/[?#]/)[0]);
    return originalDownloadText(toSpineAssetUrl(url), (text) => {
      if (typeof text === 'string' && isAtlas) {
        text = normalizeAtlasText(text);
      }
      if (typeof text === 'string') onText?.(url, text);
      success?.(text);
    }, error);
  };
  if (typeof target.downloadBinary === 'function') {
    const originalDownloadBinary = target.downloadBinary.bind(target);
    target.downloadBinary = (url, success, error) => {
      const cached = takePrefetched(url);
      if (cached) {
        Promise.resolve().then(() => success?.(cached));
        return;
      }
      return originalDownloadBinary(toSpineAssetUrl(url), success, error);
    };
  }
  const getAssetsCache = () => assetManager.cache?.assets || assetManager.assets;
  const originalLoadTexture = assetManager.loadTexture.bind(assetManager);
  assetManager.loadTexture = (url, success, error) => {
    const requestUrl = toSpineAssetUrl(url);
    const mirrorOntoPlainPath = (key) => {
      const assets = getAssetsCache();
      if (requestUrl === url || !assets) return;
      const cached = assets[key];
      if (cached !== undefined) assets[url] = cached;
    };
    originalLoadTexture(requestUrl, (path, asset) => {
      mirrorOntoPlainPath(path);
      success?.(path, asset);
    }, (path, msg) => {
      onFallback?.(path, msg);
      const canvas = (typeof OffscreenCanvas !== 'undefined')
        ? new OffscreenCanvas(1, 1)
        : document.createElement('canvas');
      if (!('OffscreenCanvas' in globalThis)) {
        canvas.width = 1;
        canvas.height = 1;
      }
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#cccccc';
      ctx.fillRect(0, 0, 1, 1);
      const texture = new spine.GLTexture(gl, canvas);
      const assets = getAssetsCache();
      if (assets) assets[path] = texture;
      mirrorOntoPlainPath(path);
      if (assetManager.errors) delete assetManager.errors[path];
      success?.(path, texture);
    });
  };
}

export function getInitialSkinName(skins) {
  if (!skins || skins.length === 0) return 'default';
  const appearanceSkins = skins.filter(s => s.name !== 'default' && !s.name.startsWith('mask_'));
  if (appearanceSkins.length > 0) {
    return appearanceSkins[0].name;
  } else {
    return 'default';
  }
}

export function setToSetupPose(skeleton) {
  if (!skeleton) return;
  if (typeof skeleton.setToSetupPose === 'function') {
    skeleton.setToSetupPose();
  } else if (typeof skeleton.setupPose === 'function') {
    skeleton.setupPose();
  }
}

export function getDrawOrder(skeleton) {
  const order = skeleton.drawOrder;
  if (Array.isArray(order)) return order;
  return order?.appliedPose ?? order?.pose ?? skeleton.slots;
}

export function getSlotAttachment(slot) {
  if (!slot) return null;
  return slot.appliedPose?.attachment ?? slot.pose?.attachment ?? slot.attachment ?? null;
}

export function setSlotAttachment(slot, attachment) {
  if (!slot) return;
  if (slot.pose?.setAttachment) {
    slot.pose.setAttachment(attachment);
  } else if (slot.pose) {
    slot.pose.attachment = attachment;
  }
  if (slot.appliedPose?.setAttachment) {
    slot.appliedPose.setAttachment(attachment);
  } else if (slot.appliedPose) {
    slot.appliedPose.attachment = attachment;
  }
  slot.attachment = attachment;
}

export function getTargetProperty(target, prop) {
  if (!target) return undefined;
  if (target.pose && target.pose[prop] !== undefined) return target.pose[prop];
  return target[prop];
}

export function setTargetProperty(target, prop, value) {
  if (!target) return;
  if (target.pose && target.pose[prop] !== undefined) {
    target.pose[prop] = value;
  }
  if (target.appliedPose && target.appliedPose[prop] !== undefined) {
    target.appliedPose[prop] = value;
  }
  target[prop] = value;
}

function getAttachmentTimelines(animation, slotIndex) {
  return animation.timelines.filter(timeline => timeline.slotIndex === slotIndex && timeline.attachmentNames);
}

const scriptedSlots = new WeakMap();

const splitName = (name) => name.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function getScriptedSlots(skeletonData) {
  const cached = scriptedSlots.get(skeletonData);
  if (cached) return cached;
  const keyed = new Set();
  const words = new Set();
  for (const { timelines } of skeletonData.animations) {
    for (const { slotIndex, attachmentNames } of timelines) {
      if (!attachmentNames) continue;
      keyed.add(slotIndex);
      for (const name of attachmentNames) {
        if (name) splitName(name).forEach(word => words.add(word));
      }
    }
  }
  const slots = words.size === 0 ? [] : skeletonData.slots.flatMap((slot, index) => {
    return getTargetProperty(slot, 'attachmentName') || keyed.has(index) ? [] : [index];
  });
  const result = { slots, words, keyed };
  scriptedSlots.set(skeletonData, result);
  return result;
}

const getAttachmentRegion = ({ region, sequence }) => region ?? sequence?.regions?.[0];

function getSlotCandidates(skeleton, slotIndex) {
  const attachments = [skeleton.data.defaultSkin, skeleton.skin].flatMap(skin => Object.values(skin?.attachments?.[slotIndex] ?? {}));
  return [...new Set(attachments)].filter(attachment => attachment?.name && getAttachmentRegion(attachment));
}

function getAttachmentArea(attachment) {
  const region = getAttachmentRegion(attachment);
  return (attachment.width * attachment.height) || (region.width * region.height) || 0;
}

export function showScriptedAttachments(skeleton) {
  const { slots, words, keyed } = getScriptedSlots(skeleton.data);
  const names = new Map();
  let shown = null;
  for (const index of slots) {
    const candidates = getSlotCandidates(skeleton, index).map(attachment => ({ attachment, words: splitName(attachment.name) }));
    if (candidates.length < 2) continue;
    shown ??= skeleton.slots.flatMap((slot, i) => {
      const name = slots.includes(i) ? null : getSlotAttachment(slot)?.name;
      return name ? [{ words: splitName(name).filter(word => words.has(word)), weight: keyed.has(i) ? skeleton.slots.length : 1 }] : [];
    });
    let best = null;
    for (const { attachment, words: own } of candidates) {
      const distinct = own.filter(word => !candidates.every(other => other.words.includes(word)));
      const score = shown.reduce((sum, other) => other.words.some(word => distinct.includes(word)) ? sum + other.weight : sum, 0);
      const area = getAttachmentArea(attachment);
      if (score > 0 && (!best || score > best.score || (score === best.score && area > best.area))) best = { attachment, score, area };
    }
    setSlotAttachment(skeleton.slots[index], best?.attachment ?? null);
    if (best) names.set(index, best.attachment.name);
  }
  return names;
}

export function getUsedAttachmentNames(skeleton, animations, scripted, slotIndex) {
  const names = new Set();
  const add = (name) => {
    if (!name) return;
    names.add(name);
    const attachment = skeleton.getAttachment(slotIndex, name);
    if (attachment) names.add(attachment.name);
  };
  const timelines = animations.flatMap(animation => getAttachmentTimelines(animation, slotIndex));
  if (!timelines.some(timeline => timeline.frames[0] === 0)) add(getTargetProperty(skeleton.data.slots[slotIndex], 'attachmentName'));
  timelines.forEach(timeline => timeline.attachmentNames.forEach(add));
  add(scripted?.get(slotIndex));
  return names;
}

export function resetSlotAttachment(skeleton, slotIndex) {
  const name = getTargetProperty(skeleton.data.slots[slotIndex], 'attachmentName');
  setSlotAttachment(skeleton.slots[slotIndex], name ? skeleton.getAttachment(slotIndex, name) : null);
}

export function initializeSkeleton(spine, atlas, skeletonDataOrText, isFileJson) {
  const atlasLoader = new spine.AtlasAttachmentLoader(atlas);
  const originalNewRegionAttachment = atlasLoader.newRegionAttachment;
  atlasLoader.newRegionAttachment = function (...args) {
    const isV43 = args.length >= 5;
    const path = isV43 ? args[3] : args[2];
    const sequence = isV43 ? args[4] : args[3];
    const isSequence = sequence && (typeof sequence.pathSuffix === 'boolean' ? sequence.pathSuffix : true);
    if (!isSequence && !atlas.findRegion(path)) {
      return null;
    }
    return originalNewRegionAttachment.apply(atlasLoader, args);
  };
  const originalNewMeshAttachment = atlasLoader.newMeshAttachment;
  atlasLoader.newMeshAttachment = function (...args) {
    const isV43 = args.length >= 5;
    const path = isV43 ? args[3] : args[2];
    const sequence = isV43 ? args[4] : args[3];
    const isSequence = sequence && (typeof sequence.pathSuffix === 'boolean' ? sequence.pathSuffix : true);
    if (!isSequence && !atlas.findRegion(path)) {
      return null;
    }
    return originalNewMeshAttachment.apply(atlasLoader, args);
  };
  const skeletonLoader = !isFileJson
    ? new spine.SkeletonBinary(atlasLoader)
    : new spine.SkeletonJson(atlasLoader);
  let data = skeletonDataOrText;
  if (typeof data === 'string' && isFileJson) {
    data = data.replace(/,(\s*[}\]])/g, '$1');
  }
  const skeletonData = skeletonLoader.readSkeletonData(data);
  const skeleton = new spine.Skeleton(skeletonData);
  const initialSkinName = getInitialSkinName(skeleton.data.skins);
  const newSkin = new spine.Skin('_');
  const initialSkin = skeleton.data.findSkin(initialSkinName);
  if (initialSkin) newSkin.addSkin(initialSkin);
  skeleton.setSkin(newSkin);
  if (!skeleton.data.defaultSkin)
    skeleton.data.defaultSkin = new spine.Skin('default');
  setToSetupPose(skeleton);
  skeleton.updateWorldTransform(2);
  const animationStateData = new spine.AnimationStateData(skeleton.data);
  const animationState = new spine.AnimationState(animationStateData);
  return { skeleton, state: animationState, initialSkinNames: [initialSkinName] };
}

export function calculateSpineMVP(spine, mvp, canvasWidth, canvasHeight, bounds, transform, options = {}) {
  const { scale: userScale = 1, x: userMoveX = 0, y: userMoveY = 0, rotation: userRotate = 0 } = transform;
  const { marginX = 0, marginY = 0, dpr = 1, contentWidth, contentHeight, screenBaseScale } = options;
  const logicalWidth = canvasWidth / dpr;
  const logicalHeight = canvasHeight / dpr;
  const centerX = bounds.offset.x + bounds.size.x * 0.5;
  const centerY = bounds.offset.y + bounds.size.y * 0.5;
  const usedWidth = (contentWidth && contentHeight) ? (contentWidth / dpr) : (logicalWidth - 2 * marginX / dpr);
  const usedHeight = (contentWidth && contentHeight) ? (contentHeight / dpr) : (logicalHeight - 2 * marginY / dpr);
  const baseScale = Math.max(
    bounds.size.x / usedWidth,
    bounds.size.y / usedHeight
  );
  let scale = baseScale / userScale;
  const width = logicalWidth * scale;
  const height = logicalHeight * scale;
  const scaleFactor = screenBaseScale ? (screenBaseScale / baseScale) : 1;
  const viewCenterX = centerX - userMoveX * scale * scaleFactor;
  const viewCenterY = centerY + userMoveY * scale * scaleFactor;
  mvp.ortho2d(
    viewCenterX - width * 0.5,
    viewCenterY - height * 0.5,
    width,
    height
  );
  if (userRotate !== 0) {
    const cos = Math.cos(Math.PI * userRotate / 180);
    const sin = Math.sin(Math.PI * userRotate / 180);
    const t1 = new spine.Matrix4();
    t1.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, centerX, centerY, 0, 1]);
    const rot = new spine.Matrix4();
    rot.set([cos, -sin, 0, 0, sin, cos, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    const t2 = new spine.Matrix4();
    t2.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -centerX, -centerY, 0, 1]);
    mvp.multiply(t1);
    mvp.multiply(rot);
    mvp.multiply(t2);
  }
}
