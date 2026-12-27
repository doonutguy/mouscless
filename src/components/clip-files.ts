/** Made by tools/add-clip.py from assets/clips. */
import type { ClipId } from '@/lib/library/clips';

export type ClipFiles = { film: number; still: number; thumb: number; inside?: number; insideStill?: number; wrong?: number };

export const CLIP_FILES: Record<ClipId, ClipFiles> = {
  pullup: {
    film: require('../../assets/clips/pullup.mp4'),
    still: require('../../assets/clips/pullup.webp'),
    thumb: require('../../assets/clips/pullup-thumb.webp'),
  },
  pushup: {
    film: require('../../assets/clips/pushup.mp4'),
    still: require('../../assets/clips/pushup.webp'),
    thumb: require('../../assets/clips/pushup-thumb.webp'),
  },
  rdl: {
    film: require('../../assets/clips/rdl.mp4'),
    still: require('../../assets/clips/rdl.webp'),
    thumb: require('../../assets/clips/rdl-thumb.webp'),
  },
  row: {
    film: require('../../assets/clips/row.mp4'),
    still: require('../../assets/clips/row.webp'),
    thumb: require('../../assets/clips/row-thumb.webp'),
    inside: require('../../assets/clips/row-inside.mp4'),
    insideStill: require('../../assets/clips/row-inside.webp'),
  },
  squat: {
    film: require('../../assets/clips/squat.mp4'),
    still: require('../../assets/clips/squat.webp'),
    thumb: require('../../assets/clips/squat-thumb.webp'),
  },
};
