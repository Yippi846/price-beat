import type { UpdateInfo } from '../lib/updates';

interface Props {
  info: UpdateInfo;
  currentVersion: string;
  onUpdate: () => void;
  onLater: () => void;
}

export function UpdateDialog({ info, currentVersion, onUpdate, onLater }: Props) {
  const notes = info.notes.length > 0 ? info.notes : ['Bug fixes and small improvements.'];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="update-title">
      <div className="modal">
        <div>
          <p className="eyebrow">New version</p>
          <h2 id="update-title" className="card-title" style={{ fontSize: 22 }}>
            Price Beat {info.version} is ready
          </h2>
          <p className="muted small" style={{ margin: '4px 0 0' }}>
            You have version {currentVersion}.
          </p>
        </div>

        <div>
          <p className="eyebrow" style={{ marginBottom: 6 }}>
            What is new
          </p>
          <ul className="plain-list">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>

        <p className="muted small" style={{ margin: 0 }}>
          Nothing changes until you tap Update now. On the Android app this opens the new APK download. On the web app it reloads the newest files.
        </p>

        <div className="stack">
          <button type="button" className="btn btn-primary btn-block" onClick={onUpdate}>
            Update now
          </button>
          <button type="button" className="btn btn-block btn-ghost" onClick={onLater}>
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
