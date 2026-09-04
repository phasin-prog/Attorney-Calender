import type { Upcoming } from '../hooks/useUpcoming'

export default function UpcomingBanner({ up }: { up: Upcoming | null }) {
  if (!up) return null
  const { item, minsLeft } = up
  const urgent = minsLeft <= 15
  const soon = minsLeft <= 60
  const label =
    minsLeft < 0
      ? `เริ่มไปแล้ว ${Math.abs(minsLeft)} นาที`
      : minsLeft === 0
        ? 'กำลังเริ่มตอนนี้'
        : `อีก ${minsLeft} นาที`
  return (
    <div
      className={`rounded-2xl p-3 text-white shadow-sm ${
        urgent ? 'bg-iosRed' : soon ? 'bg-iosOrange' : 'bg-gray-500'
      }`}
    >
      <div className="text-[13px] opacity-90">🔔 {label}: คดีกำลังมาถึง</div>
      <div className="text-[17px] font-bold">
        {item.start_time} {item.client_name}
      </div>
      <div className="text-[14px] opacity-95">
        {item.court}
        {item.room ? ` ${item.room}` : ''} · งาน: {item.owner}
      </div>
    </div>
  )
}
