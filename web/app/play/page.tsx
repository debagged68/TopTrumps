// Legacy hub URL stays available for existing links; /miniquiz is canonical.
import MiniGames, { metadata } from '../miniquiz/page';
export { metadata };
export const dynamic = 'force-dynamic';
export default MiniGames;
