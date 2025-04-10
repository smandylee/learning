import { o } from '../jsx/jsx.js'
import Style from './style.js'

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

export let tongueGameContainer = (
  <>
    {style}
    <div id="tongueGameContainer">
      {/* left-right images */}
      <img
        class="tongue-target"
        id="tongue_rice"
        src="/assets/tongue-game/rice.png"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_cake"
        src="/assets/tongue-game/cake.png"
        width="55"
      />
      <img
        class="tongue-target"
        id="tongue_donut"
        src="/assets/tongue-game/donut.png"
        width="40"
      />

      {/* up-down images */}
      <img
        class="tongue-target"
        id="tongue_candy"
        src="/assets/tongue-game/candy.png"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_marshmallow"
        src="/assets/tongue-game/marshmallow.png"
        width="40"
      />
      <img
        class="tongue-target"
        id="tongue_lollipop"
        src="/assets/tongue-game/lollipop.png"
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
