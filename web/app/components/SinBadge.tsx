import {Coins,Crown,Eye,Flame,Heart,HelpCircle} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import type {CSSProperties} from 'react';

const SINS:Record<string,{title:string;Icon:LucideIcon;ink:string;fill:string}>={
  Pride:{title:"Oooh!",Icon:Crown,ink:'#753d96',fill:'#dec7ec'},
  Greed:{title:"Losers!",Icon:Coins,ink:'#845500',fill:'#f2d184'},
  Lust:{title:"Ewww!",Icon:Heart,ink:'#ad2452',fill:'#f5c5d5'},
  Envy:{title:"Salty!",Icon:Eye,ink:'#216c42',fill:'#bde0c9'},
  Wrath:{title:"Aargh!",Icon:Flame,ink:'#aa3719',fill:'#f7c1a1'},
  Stupidity:{title:"Doh!",Icon:HelpCircle,ink:'#285a97',fill:'#c6daf1'}
};
export const SIN_NAMES=Object.keys(SINS);

export function sinTitle(name: string) {
  return Object.hasOwn(SINS, name) ? SINS[name].title : name;
}

export function sinLabel(name: string) {
  return Object.hasOwn(SINS, name) ? `${SINS[name].title} (${name})` : name;
}

export const SIN_IMAGES: Partial<Record<string, string>> = {
  Pride: '/reactions/oooh.webp',
  Greed: 'https://media0.giphy.com/media/fY56XVMZcVRCtkegup/200w_s.gif',
  Lust: '/reactions/ewww.webp',
  Envy: '/reactions/salty.webp',
  Wrath: '/reactions/aargh.webp',
  Stupidity: 'https://media0.giphy.com/media/xT5LMzIK1AdZJ4cYW4/200w_s.gif',
};

export default function SinBadge({name, hiddenScore = false}:{name:string; hiddenScore?:boolean}){
  const {title,Icon,ink,fill}=SINS[name]||{title:name,Icon:HelpCircle,ink:'#344851',fill:'#dae2e5'};
  const image = SIN_IMAGES[name];
  const icon = image ? (
    <img
      className="sin-icon"
      src={image}
      alt=""
      aria-hidden="true"
      referrerPolicy="no-referrer"
      style={{ objectFit: 'cover', borderRadius: 3 }}
    />
  ) : <Icon className="sin-icon" aria-hidden="true" />;
  return (
    <span className="sin-badge" style={{'--sin-ink':ink,'--sin-fill':fill} as CSSProperties}>
      {hiddenScore ? (
        <span className="hidden-sin-icon" aria-hidden="true">
          {icon}
          <span>?</span>
        </span>
      ) : icon}
      <span className="sin-label">{title}{title !== name && <> <small>({name})</small></>}</span>
    </span>
  );
}
