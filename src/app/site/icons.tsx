// src/app/site/icons.tsx
import { Award, Droplets, Factory, FlaskConical, Leaf, Package, Recycle, ShieldCheck, SprayCan, Sparkles, Truck, Users, type LucideIcon } from 'lucide-react'
import type { IconKey } from '@/lib/siteContent'

export const ICONS: Record<IconKey, LucideIcon> = {
  spray: SprayCan,
  flask: FlaskConical,
  droplets: Droplets,
  factory: Factory,
  shield: ShieldCheck,
  leaf: Leaf,
  truck: Truck,
  users: Users,
  award: Award,
  package: Package,
  recycle: Recycle,
  sparkles: Sparkles,
}
