import raw from '../../data/slides.json'
import type { SlidesData } from '../core/types'

// 42 個 prefab 的 bar 幾何（Unity 局部座標）。烘焙來源：data/dump_prefabs.py
export const SLIDES = raw as SlidesData
