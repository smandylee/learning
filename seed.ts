import { mkdirSync } from 'fs'
import { proxy } from "./src/proxy";

mkdirSync('uploads/action', { recursive: true })

proxy.action[1] = {
    name: 'open mouth',
    desc: 'open your month gentally',
    video_file: 'action/1-open-mouth.mp4',
    cover_image: '',
    order: 1
}
proxy.action[2] = {
    name: 'close mouth',
    desc: 'close your month gentally',
    video_file: 'action/2-close-mouth.mp4',
    cover_image: '',
    order: 2
}
proxy.action[3] = {
    name: 'open eyes',
    desc: 'open your eyes gentally',
    video_file: 'action/3-open-eyes.mp4',
    cover_image: '',
    order: 3
}