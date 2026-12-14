import { afterEach, describe, expect, it } from 'vitest'
import { readFile, unlink } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import ffmpegStatic from 'ffmpeg-static'
import { processVideo } from './video-processing'

const temporaryFiles: string[] = []

afterEach(async () => {
  await Promise.all(temporaryFiles.splice(0).map((path) => unlink(path).catch(() => undefined)))
})

async function createSyntheticMp4() {
  const path = `/tmp/creative-platform-video-fixture-${randomUUID()}.mp4`
  const childProcess = await import('node:child_process')
  await new Promise<void>((resolve, reject) => {
    const child = childProcess.spawn(ffmpegStatic!, [
      '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=160x120:d=1',
      '-f', 'lavfi', '-i', 'sine=frequency=1000:duration=1', '-shortest', '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart', '-y', path,
    ], { stdio: 'ignore' })
    child.once('error', reject)
    child.once('close', (code) => code === 0 ? resolve() : reject(new Error(`ffmpeg fixture generation exited ${code}`)))
  })
  temporaryFiles.push(path)
  return path
}

describe('video processing runtime binaries', () => {
  it('probes and transcodes a small synthetic MP4 without an ffprobe executable', async () => {
    const file = await createSyntheticMp4()
    const result = await processVideo(await readFile(file), {
      enabled: false, text: '', position: 'bottom-right', opacity: 0, fontSize: 16,
    }, { maxWidth: 320, fps: 12 })
    expect(result.width).toBe(160)
    expect(result.height).toBe(120)
    expect(result.duration).toBeGreaterThan(0.8)
    expect(result.videoCodec).toBe('h264')
    expect(result.audioCodec).toBe('aac')
    expect(result.display.length).toBeGreaterThan(0)
    expect(result.thumbnail.length).toBeGreaterThan(0)
  })
})
