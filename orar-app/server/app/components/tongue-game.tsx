import { o } from '../jsx/jsx.js'
import Style from './style.js'
import { DynamicContext } from '../context.js'
import { formatActionDesc } from '../format/action.js'

let style = Style(/* css */ `
#tongueGameContainer {
  position: absolute;
  top: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  _background-color: #ff000055;
  overflow: hidden;
}
#tongueGameContainer .tongue-target {
  position: absolute;
  color: white;
  transform: translate(-50%, -50%);
  transition: opacity 0.3s;
  opacity: 0;
  z-index: 9;
}
`)

export function formatTongueGameDesc(args: { context: DynamicContext }) {
  return formatActionDesc({
    type: 'training',
    action: {
      desc_en: 'Please pull out the tongue towards the food on screen',
      desc_zh_hk: '請伸出舌頭，向螢幕上的食物方向移動，並持續 [n] 秒。',
      desc_zh_cn: '请伸出舌头，向屏幕上的食物方向移动，并持续 [n] 秒。',
    },
    context: args.context,
  })
}

export let tongueGameContainer = (
  <>
    {style}
    <div id="tongueGameContainer">
      {/* left-right images */}
      <img
        class="tongue-target"
        id="tongue_rice"
        src="/assets/tongue-game/rice.webp"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_cake"
        src="/assets/tongue-game/cake.webp"
        width="55"
      />
      <img
        class="tongue-target"
        id="tongue_donut"
        src="/assets/tongue-game/donut.webp"
        width="40"
      />

      {/* up-down images */}
      <img
        class="tongue-target"
        id="tongue_candy"
        src="/assets/tongue-game/candy.webp"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_marshmallow"
        src="/assets/tongue-game/marshmallow.webp"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_lollipop"
        src="/assets/tongue-game/lollipop.webp"
        width="60"
      />

      {/* sound effect */}
      <audio
        id="tongue_audio"
        src="/assets/tongue-game/eating-sound.mp3"
        hidden
      ></audio>
    </div>
  </>
)
