/** Every furniture model's builder, by catalogue id. */
import { craftBuilders } from './models/crafts';
import { footballBuilders } from './models/football';
import { gamingBuilders } from './models/gaming';
import { homeBuilders } from './models/home';
import { kidsBuilders } from './models/kids';
import { musicBuilders } from './models/music';
import { plantBuilders } from './models/plants';
import { poolBuilders } from './models/pools';
import { terraceBuilders } from './models/terrace';
import { utilityBuilders } from './models/utility';
import { wallBuilders } from './models/wall';
import { coreBuilders } from './models/core';

export const builders = {
  ...coreBuilders,
  ...craftBuilders,
  ...footballBuilders,
  ...gamingBuilders,
  ...homeBuilders,
  ...kidsBuilders,
  ...musicBuilders,
  ...plantBuilders,
  ...poolBuilders,
  ...terraceBuilders,
  ...utilityBuilders,
  ...wallBuilders,
};
