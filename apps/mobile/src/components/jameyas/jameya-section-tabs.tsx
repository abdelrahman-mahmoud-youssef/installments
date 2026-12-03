import { useRouter } from 'expo-router';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { useI18n } from '@/i18n/i18n-context';

type JameyaSection = 'jameyas' | 'members';

const SECTION_ROUTES: Record<JameyaSection, '/jameyas' | '/jameya-members'> = {
  jameyas: '/jameyas',
  members: '/jameya-members',
};

export function JameyaSectionTabs({ selected }: { selected: JameyaSection }) {
  const { t } = useI18n();
  const router = useRouter();

  return (
    <SegmentedControl
      options={[
        { value: 'members', label: t('jameyas.membersTab'), icon: 'people-outline' },
        { value: 'jameyas', label: t('jameyas.jameyasTab'), icon: 'people-circle-outline' },
      ]}
      selected={selected}
      onSelect={(section) => {
        if (section !== selected) {
          router.replace(SECTION_ROUTES[section]);
        }
      }}
    />
  );
}
