export function createDefaultSpinner(): HTMLDivElement {
  const wrap = document.createElement('div');
  Object.assign(wrap.style, {
    position: 'absolute',
    left: '50%',
    top: '50%',
    transform: 'translate(-50%, -50%)',
    pointerEvents: 'none',
    zIndex: '1600',
  } as Partial<CSSStyleDeclaration>);

  const circle = document.createElement('div');
  Object.assign(circle.style, {
    width: '44px',
    height: '44px',
    border: '4px solid rgba(255,255,255,0.35)',
    borderTopColor: '#ffffff',
    borderRadius: '50%',
    animation: 'uvc-spin 0.8s linear infinite',
  } as Partial<CSSStyleDeclaration>);
  wrap.appendChild(circle);

  // Keyframes once per document
  const id = 'uvc-player-spinner-style';
  if (!document.getElementById(id)) {
    const style = document.createElement('style');
    style.id = id;
    style.textContent = '@keyframes uvc-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }';
    document.head.appendChild(style);
  }
  return wrap;
}
