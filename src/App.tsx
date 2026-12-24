import { useState, useCallback, useEffect } from 'react';
import { useGuest } from './hooks/useGuest';
import EnvelopeScene from './components/EnvelopeScene/EnvelopeScene';
import PetalField from './components/PetalField/PetalField';
import ReadingProgress from './components/ReadingProgress/ReadingProgress';
import MemoriesSection from './sections/MemoriesSection';
import InvitationSection from './sections/InvitationSection';
import GallerySection from './sections/GallerySection';
import ClosingSection from './sections/ClosingSection';
import MusicPlayer from './components/MusicPlayer/MusicPlayer';
import ChristmasExperience from './components/Christmas/ChristmasExperience';
import config from './invitation.config';

export default function App() {
  const { guest, markOpened, submitRSVP } = useGuest();
  const [christmasActive, setChristmasActive] = useState(true);
  const [envelopeOpened, setEnvelopeOpened] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('opened') === '1' || params.get('preview') === 'all';
    }
    return false;
  });

  const handleEnvelopeOpen = useCallback(() => {
    setEnvelopeOpened(true);
    document.body.classList.remove('scroll-locked');
    markOpened();
  }, [markOpened]);

  useEffect(() => {
    if (envelopeOpened) {
      document.body.classList.remove('scroll-locked');
    }
  }, [envelopeOpened]);

  return (
    <>
      {/* Christmas Opening Experience: 2s dark screen -> Ornament Intro -> Wonderland */}
      <ChristmasExperience
        guest={guest}
        introDelayMs={2000}
        onActiveChange={setChristmasActive}
      />

      {/* Background Music Player: automatically switches between Christmas & graduation tracks */}
      {config.music?.enabled && (
        <MusicPlayer
          src={christmasActive ? '/music_background_christmas_2.mp3' : config.music.src}
          volume={config.music.volume ?? 0.6}
          envelopeOpened={envelopeOpened}
          theme={christmasActive ? 'christmas' : 'default'}
        />
      )}

      {/* Reading Progress Bar - only visible after envelope opens & Christmas is closed */}
      {!christmasActive && envelopeOpened && <ReadingProgress />}

      {/* Floating Petals - active when viewing the graduation invitation */}
      <PetalField count={12} active={!christmasActive} />

      {/* Scene 1 & 2: Envelope (hidden behind Christmas experience until user clicks Quay lại) */}
      {!christmasActive && !envelopeOpened && (
        <EnvelopeScene
          onOpen={handleEnvelopeOpen}
          guest={guest}
          onMarkOpened={markOpened}
        />
      )}

      {/* Main content - untouched original graduation invitation */}
      <main
        style={{
          opacity: !christmasActive && envelopeOpened ? 1 : 0,
          transform: envelopeOpened ? 'translateY(0)' : 'translateY(30px)',
          transition: 'opacity 1s var(--ease-out-expo) 0.3s, transform 1s var(--ease-out-expo) 0.3s',
          visibility: !christmasActive && envelopeOpened ? 'visible' : 'hidden',
        }}
      >
        {/* 1. Thiệp mời tốt nghiệp */}
        <InvitationSection guest={guest} onSubmitRSVP={submitRSVP} />

        {/* 2. MEMORIES */}
        <MemoriesSection guest={guest} />

        {/* 3. THE CHAPTER BEFORE THE NEXT */}
        <GallerySection />

        {/* 4. ĐỊA ĐIỂM & SƠ ĐỒ BÃI ĐỖ XE */}
        <ClosingSection />
      </main>
    </>
  );
}
