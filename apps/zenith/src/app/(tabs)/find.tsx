import { DiscoverScreen } from '@/desktop/discover/DiscoverScreen';
import { useDesktop } from '@/ui/desktop';
import { SearchView } from '../search';

/** Search as a tab: the same search the + button opens, without Cancel. The desktop searches from its title bar, so there it's Discover. */
export default function SearchTab() {
  return useDesktop() ? <DiscoverScreen /> : <SearchView asTab />;
}
