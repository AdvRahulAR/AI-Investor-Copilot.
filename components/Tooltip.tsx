import React, { ReactNode } from 'react';

interface TooltipProps {
  children: ReactNode;
  text: string;
}

const Tooltip: React.FC<TooltipProps> = ({ children, text }) => {
  return (
    <div className="relative group flex items-center">
      {children}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-max max-w-xs
                      bg-gray-800 text-white text-xs rounded-md py-1 px-2
                      opacity-0 group-hover:opacity-100 transition-opacity duration-300
                      pointer-events-none z-50">
        {text}
        {/* Tooltip arrow */}
        <div className="absolute left-1/2 -translate-x-1/2 top-full w-0 h-0
                        border-x-4 border-x-transparent
                        border-t-4 border-t-gray-800"></div>
      </div>
    </div>
  );
};

export default Tooltip;
