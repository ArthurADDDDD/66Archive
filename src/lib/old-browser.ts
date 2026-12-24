/**
 * 旧内核（Chromium 80 起、iOS 14 起；微信、360 里还有不少）缺的几样东西，都在这里补。
 * 样式那一半见 scripts/postcss-older-browsers.cjs 和 globals.css 末尾。
 *
 * 界线：打得开、看得见、走得动、跳得起来。只差一点好看的不补。
 */

/**
 * 跑在所有框架代码前面的一小段，内联在 layout 里：
 * - `replaceAll`（Chromium 85 以前没有）：几个模块一加载就用到，缺了整站都打不开
 * - `findLast`（Chromium 97 / iOS 15.4 以前没有）：测速的第三方库用到；`randomUUID`（92 / 15.4）：在线人数用到
 * - `ResizeObserver`（iOS 13.4 以前没有）：给个空的，免得一用就抛错
 * - `AudioContext`：iOS 14.5 以前只有带前缀的那个；媒体查询的 `addEventListener`：iOS 14 以前没有
 * - `<dialog>` 的 `showModal` / `show` / `close`（iOS 15.4 以前没有）：够本站用的一个简单版，样子见 globals.css 末尾
 * - `--vh` / `--dvh`：不认 `svh` / `dvh` 的内核用它们算一屏有多高。`--vh` 只在宽度变了才重量，不跟着工具栏伸缩跳来跳去
 * - flex 里的 `gap`（Chromium 84、iOS 14.5 以前没有）：很少见了，用到才去取那一份
 * - 微信安卓把字调大时，首页那个小游戏的框会撑破：在首页按标准字号显示，别的页照读者自己的设置
 *
 * 只用最老的写法，也不许抛错：这时候还没有任何人接得住。
 */
export const OLD_BROWSER_SCRIPT = `(function(w,d){try{
var S=String.prototype,R=d.documentElement,C=w.CSS&&CSS.supports?function(p,v){return CSS.supports(p,v)}:function(){return false};
if(!S.replaceAll)S.replaceAll=function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(b)};
if(!Array.prototype.findLast)Object.defineProperty(Array.prototype,'findLast',{configurable:true,writable:true,value:function(f,t){for(var i=this.length-1;i>=0;i--)if(f.call(t,this[i],i,this))return this[i]}});
if(w.crypto&&crypto.getRandomValues&&!crypto.randomUUID)crypto.randomUUID=function(){return'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,function(c){return(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)})};
if(!w.ResizeObserver)w.ResizeObserver=function(){this.observe=this.unobserve=this.disconnect=function(){}};
if(!w.AudioContext&&w.webkitAudioContext)w.AudioContext=w.webkitAudioContext;
if(w.MediaQueryList&&!MediaQueryList.prototype.addEventListener){MediaQueryList.prototype.addEventListener=function(t,f){this.addListener(f)};MediaQueryList.prototype.removeEventListener=function(t,f){this.removeListener(f)}}
var D=d.createElement('dialog');
if(!D.showModal){var P=Object.getPrototypeOf(D);
Object.defineProperty(P,'open',{configurable:true,get:function(){return this.hasAttribute('open')},set:function(v){if(v)this.setAttribute('open','');else this.removeAttribute('open')}});
P.show=function(){this.setAttribute('open','')};
P.showModal=function(){var m=this;m.setAttribute('open','');m.setAttribute('data-modal','');
var F=[],n=m,esc=function(e){if(e.key==='Escape'&&m.dispatchEvent(new Event('cancel',{cancelable:true})))m.close()},t=setInterval(function(){if(!m.isConnected)m.__off()},300);
while((n=n.parentElement)&&n!==d.body){n.setAttribute('data-under-modal','');F.push(n)}d.addEventListener('keydown',esc);
m.__off=function(){clearInterval(t);d.removeEventListener('keydown',esc);F.forEach(function(n){n.removeAttribute('data-under-modal')});m.__off=null}};
P.close=function(){if(!this.hasAttribute('open'))return;this.removeAttribute('open');this.removeAttribute('data-modal');if(this.__off)this.__off();this.dispatchEvent(new Event('close'))}}
if(!C('height','100svh')){var W=0,f=function(){var h=w.innerHeight/100+'px';R.style.setProperty('--dvh',h);if(W!==w.innerWidth){W=w.innerWidth;R.style.setProperty('--vh',h)}};f();w.addEventListener('resize',f)}
if(!C('aspect-ratio','1')){var b=d.createElement('div');b.style.cssText='display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';b.appendChild(d.createElement('i'));b.appendChild(d.createElement('i'));R.appendChild(b);var ok=b.scrollHeight===1;R.removeChild(b);
if(!ok){var s=d.createElement('script');s.src='/flex-gap.js';s.async=true;d.head.appendChild(s)}}
if(location.pathname==='/'&&/MicroMessenger/.test(navigator.userAgent)&&/Android/.test(navigator.userAgent)){var z=function(){var J=w.WeixinJSBridge;J.invoke('setFontSizeCallback',{fontSize:0});J.on('menu:setfont',function(){J.invoke('setFontSizeCallback',{fontSize:0})})};if(w.WeixinJSBridge&&w.WeixinJSBridge.invoke)z();else d.addEventListener('WeixinJSBridgeReady',z)}
}catch(e){}})(window,document)`.replace(/\n/g, '')

/** 认不认单独写的 `translate`（Chromium 104、iOS 14.5） */
export const hasTranslate = () => typeof CSS !== 'undefined' && CSS.supports('translate', '0px')

let adds: boolean | undefined
/** 动画能不能叠在元素自己的 transform 上（Chromium 84、iOS 16）。旧 iOS 有这个字段却不照做，所以真的叠一次看看 */
function canAdd(): boolean {
  if (adds !== undefined) return adds
  const probe = document.createElement('i')
  probe.style.cssText = 'position:absolute;visibility:hidden;transform:translateX(1px)'
  document.body.append(probe)
  try {
    const test = probe.animate([{ transform: 'translateX(1px)' }, { transform: 'translateX(1px)' }], { duration: 1000, composite: 'add' })
    test.pause()
    adds = /, 2, 0\)$/.test(getComputedStyle(probe).transform)
    test.cancel()
  } catch {
    adds = false
  }
  probe.remove()
  return adds
}

/** 在元素原来的位置上叠一段动画。叠不了的内核会把原来的 transform 整个换掉（车一颠就闪回左边），那就把它写进每一帧 */
export function animateOver(node: Element, frames: Keyframe[], options: KeyframeAnimationOptions): Animation {
  if (canAdd()) return node.animate(frames, { ...options, composite: 'add' })
  const own = getComputedStyle(node).transform
  return node.animate(own === 'none' ? frames : frames.map((frame) => ({ ...frame, transform: `${own}${frame.transform && frame.transform !== 'none' ? ` ${frame.transform}` : ''}` })), options)
}
