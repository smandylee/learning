import { o } from '../jsx/jsx.js'

// TODO show traffic light in green/yellow/red color
// with emoji 🟢🟡🔴
export function ScoreTrafficLight(attrs: {
  score: number
  min: number
  max: number
}) {
  let percentage = (attrs.score - attrs.min) / (attrs.max - attrs.min)
  let user_emoji = true
  if (user_emoji) {
    return (
      <span style="font-size: 1.5rem">
        {percentage >= 2 / 3 ? '🟢' : percentage >= 1 / 3 ? '🟡' : '🔴'}
      </span>
    )
  }
  return (
    <div
      style={`
        width: 50px;
        height: 50px;
        border-radius: 50%;
        background-color: ${
          percentage >= 2 / 3 ? 'green' : percentage >= 1 / 3 ? 'orange' : 'red'
        };
			`}
    ></div>
  )
}
