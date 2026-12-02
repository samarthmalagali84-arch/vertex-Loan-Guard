export interface WebGLHealthState {
  isSupported: boolean;
  contextLost: boolean;
  tier: 'high' | 'medium' | 'low';
  rendererName: string;
}

export function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    return Boolean(gl && gl instanceof WebGLRenderingContext);
  } catch {
    return false;
  }
}

export function getWebGLRendererInfo(): { renderer: string; vendor: string } {
  if (typeof window === 'undefined') return { renderer: 'SSR', vendor: 'None' };
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext;
    if (!gl) return { renderer: 'Unknown', vendor: 'Unknown' };
    const dbgRenderInfo = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbgRenderInfo) {
      return {
        renderer: gl.getParameter(dbgRenderInfo.UNMASKED_RENDERER_WEBGL) || 'Unknown',
        vendor: gl.getParameter(dbgRenderInfo.UNMASKED_VENDOR_WEBGL) || 'Unknown',
      };
    }
    return { renderer: 'Standard WebGL', vendor: 'Generic' };
  } catch {
    return { renderer: 'Fallback', vendor: 'Generic' };
  }
}

export function setupContextLossRecovery(
  canvas: HTMLCanvasElement,
  onLost?: () => void,
  onRestored?: () => void
): () => void {
  const handleLost = (e: Event) => {
    e.preventDefault();
    console.warn('[3D Scene Health] WebGL context lost. Attempting recovery...');
    onLost?.();
  };

  const handleRestored = () => {
    console.info('[3D Scene Health] WebGL context restored.');
    onRestored?.();
  };

  canvas.addEventListener('webglcontextlost', handleLost, false);
  canvas.addEventListener('webglcontextrestored', handleRestored, false);

  return () => {
    canvas.removeEventListener('webglcontextlost', handleLost);
    canvas.removeEventListener('webglcontextrestored', handleRestored);
  };
}
