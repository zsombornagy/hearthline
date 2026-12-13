import { Scene } from './scene/Scene';
import { FloorBar } from './ui/FloorBar';
import { BackupReminder, Houses } from './ui/Houses';
import { Inspector } from './ui/Inspector';
import { WhatsNew } from './ui/WhatsNew';
import { MyPictures } from './ui/MyPictures';
import { KeyHelp } from './ui/KeyHelp';
import { Panel, ToolRail } from './ui/Panels';
import { TopBar } from './ui/TopBar';
import { useShortcuts } from './ui/shortcuts';
import { useStore } from './store/store';

export function App() {
  useShortcuts();
  const view = useStore((s) => s.view);
  const tool = useStore((s) => s.tool.type);
  return (
    <div className="app">
      <TopBar />
      <main className={`stage ${tool === 'select' ? '' : 'building'}`}>
        <Scene />
        {view !== 'walk' && (
          <>
            <ToolRail />
            <Panel />
            <Inspector />
          </>
        )}
        <FloorBar />
        <KeyHelp />
        <WhatsNew />
        <MyPictures />
        <Houses />
        <BackupReminder />
      </main>
    </div>
  );
}
