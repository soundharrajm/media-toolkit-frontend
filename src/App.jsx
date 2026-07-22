import React, { useState } from 'react'
import SdrTab from './components/SdrTab.jsx'
import ThumbnailsTab from './components/ThumbnailsTab.jsx'
import MomentsTab from './components/MomentsTab.jsx'
import DolbyTab from './components/DolbyTab.jsx'

const TABS = [
  { key: 'sdr', label: 'DV \u2192 SDR' },
  { key: 'thumbnails', label: 'Thumbnails' },
  { key: 'moments', label: 'Moments' },
  { key: 'dolby', label: 'Dolby Tools' },
]

export default function App() {
  const [activeTab, setActiveTab] = useState('sdr')

  return (
    <>
      <header>
        <div className="brand">
          <span className="mark">MTK</span>
          <h1>Media Toolkit</h1>
        </div>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.key}
              className={`tab-btn ${activeTab === t.key ? 'active' : ''}`}
              onClick={() => setActiveTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {activeTab === 'sdr' && <SdrTab />}
        {activeTab === 'thumbnails' && <ThumbnailsTab />}
        {activeTab === 'moments' && <MomentsTab />}
        {activeTab === 'dolby' && <DolbyTab />}
      </main>
    </>
  )
}
