/**
 * AssetLibrary - 内置 SVG 素材库
 * 科普常用图标，手绘风格线条 + 少量填充
 */
const AssetLibrary = {
  categories: [
    {
      name: '科学',
      items: [
        {
          name: '原子',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <ellipse cx="100" cy="100" rx="80" ry="30" fill="none" stroke="#2c2c2c" stroke-width="3" transform="rotate(0 100 100)"/>
  <ellipse cx="100" cy="100" rx="80" ry="30" fill="none" stroke="#2c2c2c" stroke-width="3" transform="rotate(60 100 100)"/>
  <ellipse cx="100" cy="100" rx="80" ry="30" fill="none" stroke="#2c2c2c" stroke-width="3" transform="rotate(120 100 100)"/>
  <circle cx="100" cy="100" r="12" fill="#c45a3c" stroke="#2c2c2c" stroke-width="3"/>
  <circle cx="24" cy="80" r="5" fill="#3a7bd5" stroke="#2c2c2c" stroke-width="2"/>
  <circle cx="160" cy="130" r="5" fill="#3a7bd5" stroke="#2c2c2c" stroke-width="2"/>
  <circle cx="120" cy="32" r="5" fill="#3a7bd5" stroke="#2c2c2c" stroke-width="2"/>
</svg>`
        },
        {
          name: 'DNA',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M70 20 C70 50, 130 50, 130 80 C130 110, 70 110, 70 140 C70 170, 130 170, 130 190" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M130 20 C130 50, 70 50, 70 80 C70 110, 130 110, 130 140 C130 170, 70 170, 70 190" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="78" y1="35" x2="122" y2="35" stroke="#c45a3c" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="50" x2="110" y2="50" stroke="#3a7bd5" stroke-width="3" stroke-linecap="round"/>
  <line x1="100" y1="65" x2="100" y2="65" stroke="#1a6b5a" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="80" x2="110" y2="80" stroke="#e8c84a" stroke-width="3" stroke-linecap="round"/>
  <line x1="78" y1="95" x2="122" y2="95" stroke="#c45a3c" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="110" x2="110" y2="110" stroke="#3a7bd5" stroke-width="3" stroke-linecap="round"/>
  <line x1="100" y1="125" x2="100" y2="125" stroke="#1a6b5a" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="140" x2="110" y2="140" stroke="#e8c84a" stroke-width="3" stroke-linecap="round"/>
  <line x1="78" y1="155" x2="122" y2="155" stroke="#c45a3c" stroke-width="3" stroke-linecap="round"/>
  <line x1="90" y1="170" x2="110" y2="170" stroke="#3a7bd5" stroke-width="3" stroke-linecap="round"/>
</svg>`
        },
        {
          name: '烧杯',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M60 30 L60 130 C60 160, 80 175, 100 175 C120 175, 140 160, 140 130 L140 30" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="50" y1="30" x2="150" y2="30" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M65 100 C75 90, 85 105, 95 95 C105 85, 115 100, 135 95" fill="none" stroke="#3a7bd5" stroke-width="3" stroke-linecap="round"/>
  <rect x="65" y="100" width="70" height="70" rx="0" fill="#3a7bd5" opacity="0.25" stroke="none"/>
  <path d="M65 100 L65 130 C65 157, 82 170, 100 170 C118 170, 135 157, 135 130 L135 100" fill="#3a7bd5" fill-opacity="0.2" stroke="none"/>
  <line x1="55" y1="55" x2="60" y2="55" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round"/>
  <line x1="55" y1="75" x2="60" y2="75" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round"/>
</svg>`
        },
        {
          name: '显微镜',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M95 45 L105 45 L115 140" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M95 45 L85 140" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="100" cy="35" rx="15" ry="10" fill="none" stroke="#2c2c2c" stroke-width="3"/>
  <circle cx="100" cy="25" r="8" fill="#1a6b5a" fill-opacity="0.3" stroke="#2c2c2c" stroke-width="3"/>
  <rect x="88" y="55" width="24" height="12" rx="2" fill="none" stroke="#2c2c2c" stroke-width="3"/>
  <line x1="80" y1="100" x2="120" y2="100" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
  <rect x="92" y="100" width="16" height="6" fill="#e8c84a" fill-opacity="0.4" stroke="#2c2c2c" stroke-width="2" rx="1"/>
  <line x1="60" y1="170" x2="140" y2="170" stroke="#2c2c2c" stroke-width="5" stroke-linecap="round"/>
  <line x1="70" y1="140" x2="130" y2="140" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <rect x="85" y="140" width="30" height="30" fill="none" stroke="#2c2c2c" stroke-width="3" rx="2"/>
</svg>`
        },
        {
          name: '试管',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M80 25 L80 140 C80 165, 95 180, 110 180 C125 180, 140 165, 140 140 L140 25" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <line x1="72" y1="25" x2="148" y2="25" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M85 110 L85 140 C85 160, 97 175, 110 175 C123 175, 135 160, 135 140 L135 110" fill="#1a6b5a" fill-opacity="0.3" stroke="none"/>
  <path d="M85 110 C95 105, 105 115, 115 108 C125 101, 130 112, 135 110" fill="none" stroke="#1a6b5a" stroke-width="2" stroke-linecap="round"/>
  <circle cx="100" cy="140" r="3" fill="#e8c84a" opacity="0.6"/>
  <circle cx="115" cy="150" r="4" fill="#e8c84a" opacity="0.5"/>
  <circle cx="108" cy="130" r="2" fill="#e8c84a" opacity="0.7"/>
  <path d="M110 95 L130 75" fill="none" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round"/>
  <path d="M130 75 L138 68" fill="none" stroke="#c45a3c" stroke-width="2" stroke-linecap="round"/>
  <path d="M115 85 L135 65" fill="none" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round" stroke-dasharray="3 3"/>
</svg>`
        }
      ]
    },
    {
      name: '技术',
      items: [
        {
          name: '齿轮',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M100 30 L108 30 L112 45 L120 42 L128 30 L135 35 L130 50 L138 55 L150 45 L155 52 L145 63 L150 70 L165 65 L168 73 L155 80 L157 88 L172 90 L172 98 L157 100 L155 108 L168 115 L165 123 L150 118 L145 125 L155 136 L150 143 L138 133 L130 138 L135 153 L128 158 L120 146 L112 143 L108 158 L100 158 L96 143 L88 146 L80 158 L73 153 L78 138 L70 133 L58 143 L53 136 L63 125 L58 118 L43 123 L40 115 L53 108 L51 100 L36 98 L36 90 L51 88 L53 80 L40 73 L43 65 L58 70 L63 63 L53 52 L58 45 L70 55 L78 50 L73 35 L80 30 L88 42 L96 45 Z" fill="none" stroke="#2c2c2c" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="104" cy="94" r="25" fill="none" stroke="#2c2c2c" stroke-width="3"/>
  <circle cx="104" cy="94" r="10" fill="#c45a3c" fill-opacity="0.3" stroke="#2c2c2c" stroke-width="3"/>
</svg>`
        },
        {
          name: '火箭',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M100 20 C100 20, 75 60, 75 110 L65 135 L75 130 L75 145 L90 165 L100 150 L110 165 L125 145 L125 130 L135 135 L125 110 C125 60, 100 20, 100 20 Z" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M100 20 C100 20, 85 50, 82 80 L100 70 L118 80 C115 50, 100 20, 100 20 Z" fill="#c45a3c" fill-opacity="0.3" stroke="none"/>
  <circle cx="100" cy="90" r="10" fill="#3a7bd5" fill-opacity="0.3" stroke="#2c2c2c" stroke-width="3"/>
  <path d="M90 165 C93 175, 97 185, 100 190 C103 185, 107 175, 110 165" fill="none" stroke="#e8c84a" stroke-width="3" stroke-linecap="round"/>
  <path d="M93 170 C96 178, 100 182, 100 182 C100 182, 104 178, 107 170" fill="#e8c84a" fill-opacity="0.3" stroke="none"/>
  <line x1="65" y1="135" x2="50" y2="140" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
  <line x1="135" y1="135" x2="150" y2="140" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
</svg>`
        },
        {
          name: '电脑',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect x="30" y="35" width="140" height="95" rx="6" fill="none" stroke="#2c2c2c" stroke-width="4"/>
  <rect x="38" y="43" width="124" height="75" rx="2" fill="#3a7bd5" fill-opacity="0.1" stroke="#2c2c2c" stroke-width="2"/>
  <line x1="80" y1="130" x2="120" y2="130" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M80 130 L70 155" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M120 130 L130 155" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="55" y1="155" x2="145" y2="155" stroke="#2c2c2c" stroke-width="5" stroke-linecap="round"/>
  <line x1="55" y1="68" x2="75" y2="68" stroke="#1a6b5a" stroke-width="3" stroke-linecap="round"/>
  <line x1="55" y1="78" x2="95" y2="78" stroke="#e8c84a" stroke-width="3" stroke-linecap="round"/>
  <line x1="55" y1="88" x2="85" y2="88" stroke="#c45a3c" stroke-width="3" stroke-linecap="round"/>
  <line x1="55" y1="98" x2="70" y2="98" stroke="#3a7bd5" stroke-width="3" stroke-linecap="round"/>
  <rect x="110" y="60" width="40" height="30" rx="2" fill="#e8c84a" fill-opacity="0.15" stroke="#2c2c2c" stroke-width="2"/>
</svg>`
        },
        {
          name: 'WiFi',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M100 160 C100 160, 95 150, 100 145 C105 150, 100 160, 100 160 Z" fill="#2c2c2c" stroke="#2c2c2c" stroke-width="2"/>
  <path d="M70 130 C80 115, 95 108, 100 108 C105 108, 120 115, 130 130" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M50 105 C65 85, 85 72, 100 72 C115 72, 135 85, 150 105" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M28 78 C50 52, 75 38, 100 38 C125 38, 150 52, 172 78" fill="none" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M70 130 C80 115, 95 108, 100 108 C105 108, 120 115, 130 130" fill="none" stroke="#3a7bd5" stroke-width="2" stroke-linecap="round" opacity="0.3"/>
  <path d="M50 105 C65 85, 85 72, 100 72 C115 72, 135 85, 150 105" fill="none" stroke="#3a7bd5" stroke-width="2" stroke-linecap="round" opacity="0.3"/>
  <path d="M28 78 C50 52, 75 38, 100 38 C125 38, 150 52, 172 78" fill="none" stroke="#3a7bd5" stroke-width="2" stroke-linecap="round" opacity="0.3"/>
</svg>`
        }
      ]
    },
    {
      name: '自然',
      items: [
        {
          name: '地球',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="80" fill="#3a7bd5" fill-opacity="0.15" stroke="#2c2c2c" stroke-width="4"/>
  <ellipse cx="100" cy="100" rx="40" ry="80" fill="none" stroke="#2c2c2c" stroke-width="3"/>
  <path d="M25 80 C50 75, 75 78, 100 80 C125 82, 150 78, 175 80" fill="none" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
  <path d="M25 120 C50 125, 75 122, 100 120 C125 118, 150 122, 175 120" fill="none" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
  <path d="M60 45 C70 50, 80 48, 95 52 C100 55, 90 65, 80 60 C70 55, 60 50, 60 45 Z" fill="#1a6b5a" fill-opacity="0.4" stroke="#2c2c2c" stroke-width="2"/>
  <path d="M110 85 C125 80, 140 90, 145 100 C150 110, 135 120, 120 115 C105 110, 100 95, 110 85 Z" fill="#1a6b5a" fill-opacity="0.4" stroke="#2c2c2c" stroke-width="2"/>
  <path d="M70 125 C80 120, 95 130, 90 140 C85 150, 70 145, 70 135 Z" fill="#1a6b5a" fill-opacity="0.4" stroke="#2c2c2c" stroke-width="2"/>
</svg>`
        },
        {
          name: '树木',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <rect x="90" y="130" width="20" height="50" fill="#8B6914" fill-opacity="0.4" stroke="#2c2c2c" stroke-width="4" rx="3"/>
  <path d="M100 25 L55 90 L75 90 L45 130 L155 130 L125 90 L145 90 Z" fill="#1a6b5a" fill-opacity="0.3" stroke="#2c2c2c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M100 40 L100 80" fill="none" stroke="#1a6b5a" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  <path d="M85 70 L100 55 L115 70" fill="none" stroke="#1a6b5a" stroke-width="2" stroke-linecap="round" opacity="0.5"/>
  <line x1="60" y1="180" x2="140" y2="180" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
</svg>`
        },
        {
          name: '太阳',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="35" fill="#e8c84a" fill-opacity="0.3" stroke="#2c2c2c" stroke-width="4"/>
  <line x1="100" y1="20" x2="100" y2="50" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="100" y1="150" x2="100" y2="180" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="20" y1="100" x2="50" y2="100" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="150" y1="100" x2="180" y2="100" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="43" y1="43" x2="65" y2="65" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="135" y1="135" x2="157" y2="157" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="43" y1="157" x2="65" y2="135" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <line x1="135" y1="65" x2="157" y2="43" stroke="#2c2c2c" stroke-width="4" stroke-linecap="round"/>
  <path d="M85 90 C88 85, 95 82, 100 85" fill="none" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round"/>
  <path d="M105 90 C108 85, 115 82, 118 85" fill="none" stroke="#2c2c2c" stroke-width="2" stroke-linecap="round"/>
  <path d="M88 108 C93 115, 107 115, 112 108" fill="none" stroke="#2c2c2c" stroke-width="3" stroke-linecap="round"/>
</svg>`
        },
        {
          name: '水滴',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <path d="M100 25 C100 25, 55 95, 55 130 C55 160, 75 180, 100 180 C125 180, 145 160, 145 130 C145 95, 100 25, 100 25 Z" fill="#3a7bd5" fill-opacity="0.2" stroke="#2c2c2c" stroke-width="4" stroke-linejoin="round"/>
  <path d="M80 120 C80 105, 90 95, 95 90" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
  <path d="M75 135 C75 130, 78 125, 82 122" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" opacity="0.4"/>
</svg>`
        }
      ]
    },
    {
      name: '符号',
      items: [
        {
          name: '问号',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="78" fill="#e8c84a" fill-opacity="0.1" stroke="#2c2c2c" stroke-width="4"/>
  <path d="M75 72 C75 50, 95 40, 105 40 C118 40, 132 50, 132 68 C132 85, 115 88, 105 95 L105 112" fill="none" stroke="#2c2c2c" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="105" cy="140" r="6" fill="#c45a3c" stroke="#2c2c2c" stroke-width="3"/>
</svg>`
        },
        {
          name: '感叹号',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="78" fill="#c45a3c" fill-opacity="0.1" stroke="#2c2c2c" stroke-width="4"/>
  <line x1="100" y1="45" x2="100" y2="120" stroke="#2c2c2c" stroke-width="6" stroke-linecap="round"/>
  <circle cx="100" cy="148" r="7" fill="#e8c84a" stroke="#2c2c2c" stroke-width="3"/>
</svg>`
        },
        {
          name: '对勾',
          svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="78" fill="#1a6b5a" fill-opacity="0.1" stroke="#2c2c2c" stroke-width="4"/>
  <path d="M55 105 L85 140 L148 65" fill="none" stroke="#1a6b5a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`
        }
      ]
    }
  ]
};
