import raw from '../../data/tables.json'
import type { TablesData, WifiTablesData } from '../core/types'

// 41 張 SlideTables 判定佇列。烘焙來源：data/dump_tables.py
export const TABLES = (raw as { tables: TablesData }).tables

// wifi 判定佇列（3 條 lane：R/Center/L），modern/classic 佇列結構本身不同（非只差時間窗）
export const WIFI_TABLES = (raw as { wifi: WifiTablesData }).wifi
