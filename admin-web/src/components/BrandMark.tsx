import React from 'react';
export const BrandMark: React.FC<{ className?: string }> = ({ className = 'w-8 h-8' }) => <img src="/branding/sahyan_symbol_primary.svg" alt="Sahyān" className={`${className} shrink-0 object-contain`} />;
