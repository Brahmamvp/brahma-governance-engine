// src/components/Sidebar.jsx
import React from 'react';

const Sidebar = ({ onOpenContext, activeView, setActiveView }) => {
  // These ids match VIEWS in App.jsx
  const menuItems = [
    {
      name: 'Dashboard',
      id: 'Dashboard',
      icon:
        'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
    },
    {
      name: 'Analytics',
      id: 'Analytics',
      icon: 'M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z',
    },
    {
      name: 'Audit History',
      id: 'Audit History',
      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
    },
    {
      name: 'Settings',
      id: 'Settings',
      icon:
        'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.89 3.31.877 2.42 2.42a1.724 1.724 0 001.065 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.065 2.573c.89 1.543-.877 3.31-2.42 2.42a1.724 1.724 0 00-2.573 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.065c-1.543.89-3.31-.877-2.42-2.42a1.724 1.724 0 00-1.065-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.065-2.573c-.89-1.543.877-3.31 2.42-2.42.996.575 2.247.143 2.573-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    },
  ];

  return (
    <div
      className="fixed top-0 left-0 h-screen w-20 p-4 z-50 
                 bg-gray-900/90 backdrop-blur-md 
                 flex flex-col items-center justify-between border-r border-white/10"
    >
      <div className="text-xl font-black text-neon-blue mt-2 mb-12 shadow-neon-blue/50 shadow-sm">
        B
      </div>

      <nav className="flex flex-col space-y-8 flex-grow">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveView(item.id)}
            className={`p-3 rounded-xl transition-all duration-200 group relative
                        ${
                          activeView === item.id
                            ? 'bg-neon-blue text-white shadow-lg shadow-neon-blue/40'
                            : 'text-white/30 hover:bg-white/10 hover:text-white'
                        }`}
          >
            <svg
              className="w-6 h-6"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d={item.icon}
              />
            </svg>
            <span className="absolute left-16 top-1/2 -translate-y-1/2 bg-black text-white text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50">
              {item.name}
            </span>
          </button>
        ))}
      </nav>

      <button
        onClick={onOpenContext}
        className="mb-4 p-3 rounded-xl bg-white/5 text-neon-blue hover:bg-neon-blue/20 transition-colors"
      >
        <svg
          className="w-6 h-6"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      </button>
    </div>
  );
};

export default Sidebar;
