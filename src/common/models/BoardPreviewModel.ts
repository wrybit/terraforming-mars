import {BoardName} from '../boards/BoardName';
import {SpaceModel} from './SpaceModel';
import {MilestoneName} from '../ma/MilestoneName';
import {AwardName} from '../ma/AwardName';

/** Board of a game that is about to be created (preview on the "Create game" page). */
export type BoardPreviewModel = {
  boardName: BoardName;
  spaces: Array<SpaceModel>;
  // Milestones and awards this board brings ("Board-defined"), the start of a hand-picked selection
  milestones: Array<MilestoneName>;
  awards: Array<AwardName>;
};
