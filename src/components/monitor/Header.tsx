'use client'

import {
  Menu,
  Sun,
  Cloud,
  CloudRain,
  Zap,
  Droplet,
  Wind,
  Bell as BellIcon,
  ChevronDown,
  Shield,
  Brain,
  Activity,
  Route,
} from 'lucide-react'

interface HeaderProps {
  t: (key: string) => string
  locale: 'en' | 'hi'
  currentTime: Date
  weather: { condition: string; temp: number; humidity: number; wind: number }
  notifications: Array<{ id: string; message: string; time: string; read: boolean }>
  onNotificationRead: (id: string) => void
  onMenuClick: () => void
  sidebarOpen: boolean
  userRole: 'municipality' | 'recycler'
}

const weatherIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  sunny: Sun,
  cloudy: Cloud,
  rainy: CloudRain,
  stormy: Zap,
}

const weatherLabels: Record<string, { en: string; hi: string }> = {
  sunny: { en: 'Sunny', hi: 'धूप' },
  cloudy: { en: 'Cloudy', hi: 'बादल' },
  rainy: { en: 'Rainy', hi: 'बारिश' },
  stormy: { en: 'Stormy', hi: 'तूफान' },
}

export default function Header({
  t,
  locale,
  currentTime,
  weather,
  notifications,
  onNotificationRead,
  onMenuClick,
  sidebarOpen,
  userRole,
}: HeaderProps) {
  const unreadCount = notifications.filter(n => !n.read).length

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const WeatherIcon = weatherIcons[weather.condition] || Sun
  const weatherLabel = weatherLabels[weather.condition]?.[locale] || weather.condition

  return (
    <header className="sticky top-[108px] z-40 bg-white/95 backdrop-blur-sm border-b border-gray-200 flex-shrink-0 monitor-compact-header w-full">
      <div className="flex items-center justify-between h-full px-3 sm:px-4 lg:px-6">
        {/* Left Section */}
        <div className="flex items-center gap-2">
          <button
            className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
            onClick={onMenuClick}
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="hidden sm:flex items-center gap-2 px-2 py-1 bg-gradient-to-r from-saffron/10 to-green/10 rounded-lg border border-saffron/20">
            <div className="w-5 h-5 bg-gradient-to-br from-saffron to-saffron-dark rounded flex items-center justify-center">
              <Route className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-bold text-navy monitor-text-lg">
              {t('icro.title')}
            </span>
          </div>
        </div>

        {/* Center Section - Title, Subtitle, Date, Time, Weather */}
        <div className="flex-1 flex flex-col items-center gap-0.5 px-3">
          <div className="flex items-center gap-1.5">
            <Brain className="w-4 h-4 text-saffron" />
            <span className="font-semibold text-navy monitor-text-sm">{t('icro.aiSubtitle')}</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 monitor-text-xs text-gray-500">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-navy monitor-text-sm">{formatTime(currentTime)}</span>
              <span className="text-gray-300">|</span>
              <span>{formatDate(currentTime)}</span>
            </div>
            <div className="flex items-center gap-2">
              <WeatherIcon className="w-3.5 h-3.5 text-saffron" />
              <span className="font-medium text-gray-700">{weatherLabel}</span>
              <span className="px-1.5 py-0.5 bg-gray-100 rounded text-gray-600 monitor-text-xs">{weather.temp}°C</span>
              <span className="flex items-center gap-1">
                <Droplet className="w-2.5 h-2.5" />
                <span>{weather.humidity}%</span>
              </span>
              <span className="flex items-center gap-1">
                <Wind className="w-2.5 h-2.5" />
                <span>{weather.wind} km/h</span>
              </span>
            </div>
          </div>
        </div>

        {/* Right Section - Notifications, Live Indicator, User */}
        <div className="flex items-center gap-2">
          {/* Live System Indicator */}
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 bg-green/10 text-green rounded-full monitor-text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse" />
            {t('icro.liveIndicator')}
          </div>

          {/* Notifications */}
          <div className="relative">
            <button
              className="relative p-1.5 rounded-lg hover:bg-gray-100 text-gray-600 transition-colors"
              aria-label="Notifications"
            >
              <BellIcon className="w-4.5 h-4.5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-red-500 text-white text-[0.55rem] font-medium rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* User Profile */}
          <div className="relative">
            <button
              className="flex items-center gap-1.5 px-2 py-1 hover:bg-gray-50 rounded-lg transition-colors"
              aria-label="User menu"
            >
              <div className="w-7 h-7 bg-gradient-to-br from-saffron to-saffron-dark rounded-lg flex items-center justify-center">
                <Shield className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="hidden md:block text-left">
                <p className="font-medium text-navy monitor-text-xs">
                  {userRole === 'municipality' ? 'Municipality Officer' : 'Recycler Operator'}
                </p>
                <p className="text-gray-500 monitor-text-xs">Swachh Sankalp</p>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}