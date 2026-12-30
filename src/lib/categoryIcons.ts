import type { IconType } from 'react-icons'
import { TbBolt, TbBuilding, TbBuildingCommunity, TbCloud, TbDeviceMobile, TbDroplet, TbFlame, TbHome, TbReceipt, TbShieldCheck, TbWifi } from 'react-icons/tb'
import type { Category } from '../../shared/categories'

export const CATEGORY_ICON: Record<Category, IconType> = {
  electricity: TbBolt,
  water: TbDroplet,
  gas: TbFlame,
  arnona: TbBuildingCommunity,
  internet: TbWifi,
  phone: TbDeviceMobile,
  cloud: TbCloud,
  rent: TbHome,
  insurance: TbShieldCheck,
  committee: TbBuilding,
  other: TbReceipt,
}
