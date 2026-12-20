import { useCallback, useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import type {
  StudioGender,
  StudioOpenPayload,
  StudioPiece,
  StudioProgress,
  StudioResults,
  StudioReviewDecision,
  StudioReviewItem,
  StudioRunSummary,
  StudioStep,
} from '@illenium-appearance/contract';
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  KeyBar,
  ProgressBar,
  SelectField,
  Table,
  Tabs,
  useEscape,
  Window,
  type SelectOption,
} from '@illume';
import { onNuiMessage, post, send } from '../nui';
import { S } from './strings';
import { describeItem, parsePieces, reviewImageUrl, SCOPES, STEP_ORDER } from './model';

type Tab = 'run' | 'review' | 'results';

interface StudioPanelProps {
  payload: StudioOpenPayload;
}

/** The capture studio's staff panel (illenium-appearance docs/capture-studio.md): runs, review queue, results */
export function StudioPanel({ payload }: StudioPanelProps) {
  const [tab, setTab] = useState<Tab>('run');
  const [running, setRunning] = useState(payload.running);
  const [progress, setProgress] = useState<StudioProgress | undefined>(payload.progress);
  const [summary, setSummary] = useState<StudioRunSummary>();

  useEffect(
    () =>
      onNuiMessage(message => {
        if (message.type === 'studio_progress') {
          setRunning(true);
          setProgress(message.payload);
        } else if (message.type === 'studio_run_end') {
          setRunning(false);
          setProgress(undefined);
          setSummary(message.payload);
        }
      }),
    [],
  );

  const close = useCallback(() => send('studio_close'), []);
  useEscape(close, true, { base: true });

  // The review's live stand-in only while the Review tab is open (and no run goes on)
  const reviewing = tab === 'review' && !running;

  return (
    <div className="ap-shell">
      <Window
        title={S.title}
        placement="left"
        width={620}
        maxHeight="none"
        trapFocus={false}
        className="ap-left ap-studio"
        onClose={close}
        footer={<KeyBar items={[{ keys: ['Esc'], label: S.close }]} />}
      >
        <Tabs<Tab>
          label={S.title}
          value={tab}
          onChange={setTab}
          items={[
            { id: 'run', label: S.tabs.run, badge: running ? <Badge tone="accent">{S.running}</Badge> : undefined },
            { id: 'review', label: S.tabs.review, disabled: running },
            { id: 'results', label: S.tabs.results },
          ]}
        />
        <div className="ap-studio__body">
          {tab === 'run' && (
            <RunTab
              screenshot={payload.screenshot}
              running={running}
              progress={progress}
              summary={summary}
              onStarted={() => {
                setRunning(true);
                setSummary(undefined);
              }}
            />
          )}
          {reviewing && <ReviewTab resource={payload.resource} />}
          {tab === 'results' && <ResultsTab summary={summary} running={running} onStarted={() => setRunning(true)} />}
        </div>
      </Window>
    </div>
  );
}

// ---- Run ----------------------------------------------------------------------------------------------------------

function RunTab({
  screenshot,
  running,
  progress,
  summary,
  onStarted,
}: {
  screenshot: boolean;
  running: boolean;
  progress?: StudioProgress;
  summary?: StudioRunSummary;
  onStarted: () => void;
}) {
  const [scope, setScope] = useState('missing');
  const [gender, setGender] = useState<'both' | StudioGender>('both');
  const [steps, setSteps] = useState<Record<StudioStep, boolean>>({
    thumbnails: true,
    arms: true,
    gloves: true,
    layering: true,
  });
  const [paused, setPaused] = useState(false);
  const [error, setError] = useState<string>();

  const start = async () => {
    setError(undefined);
    const answer = await post('studio_run', { scope, gender: gender === 'both' ? undefined : gender, steps }).catch(
      () => ({ error: 'callback' }),
    );
    if (answer.error) setError(answer.error);
    else {
      setPaused(false);
      onStarted();
    }
  };
  const togglePause = async () => {
    const answer = await post('studio_pause', { paused: !paused }).catch(() => ({ paused }));
    setPaused(answer.paused);
  };

  if (running) {
    const done = progress ? (progress.done ?? progress.drawable) + 1 : 0;
    return (
      <div className="ap-studio__stack">
        {progress ? (
          <>
            <div className="ap-studio__line">
              <strong>{S.steps[progress.step]}</strong>
              <span>
                {progress.gender} · {progress.kind}:{progress.id} · #{progress.drawable}
              </span>
            </div>
            <ProgressBar
              label={S.progress}
              value={done}
              max={Math.max(progress.total, 1)}
              valueText={`${done} / ${progress.total}`}
            />
            <div className="ap-studio__line">
              <Badge tone="success">{`${progress.shots} ${S.images}`}</Badge>
              <Badge tone="warning">{`${progress.empty} ${S.withoutImage}`}</Badge>
              <Badge tone="danger">{`${progress.failed} ${S.failed}`}</Badge>
            </div>
          </>
        ) : (
          <span>{S.starting}</span>
        )}
        <div className="ap-studio__line">
          <Button variant="secondary" onClick={togglePause}>
            {paused ? S.resume : S.pause}
          </Button>
          <Button variant="danger" onClick={() => send('studio_stop')}>
            {S.stop}
          </Button>
        </div>
      </div>
    );
  }

  const genderOptions: SelectOption<'both' | StudioGender>[] = [
    { value: 'both', label: S.bothGenders },
    { value: 'male', label: S.male },
    { value: 'female', label: S.female },
  ];
  return (
    <div className="ap-studio__stack">
      {!screenshot && <Badge tone="danger">{S.noScreenshot}</Badge>}
      <SelectField label={S.scope} options={SCOPES} value={scope} onChange={setScope} />
      <SelectField label={S.gender} options={genderOptions} value={gender} onChange={setGender} />
      <fieldset className="ap-studio__steps">
        <legend>{S.stepsLabel}</legend>
        {STEP_ORDER.map(step => (
          <Checkbox
            key={step}
            label={S.steps[step]}
            checked={steps[step]}
            onChange={checked => setSteps({ ...steps, [step]: checked })}
          />
        ))}
      </fieldset>
      {error && <Badge tone="danger">{S.errors[error] ?? error}</Badge>}
      <Button variant="primary" onClick={start} disabled={!screenshot || !STEP_ORDER.some(step => steps[step])}>
        {S.start}
      </Button>
      {summary && <SummaryView summary={summary} />}
    </div>
  );
}

function SummaryView({ summary }: { summary: StudioRunSummary }) {
  const state = summary.error
    ? S.ended.error
    : summary.aborted
      ? S.ended.aborted
      : summary.cancelled
        ? S.ended.cancelled
        : S.ended.done;
  const results = Object.entries(summary.results ?? {});
  return (
    <div className="ap-studio__stack">
      <div className="ap-studio__line">
        <strong>{state}</strong>
        <Badge tone="success">{`${summary.shots} ${S.images}`}</Badge>
        <Badge tone="warning">{`${summary.empty.length} ${S.withoutImage}`}</Badge>
        <Badge tone="danger">{`${summary.failed} ${S.failed}`}</Badge>
      </div>
      {summary.aborted && <span className="ap-hint">{summary.aborted}</span>}
      {results.map(([step, counts]) => (
        <span key={step} className="ap-hint">
          {S.steps[step as StudioStep] ?? step}: {formatCounts(counts)}
        </span>
      ))}
    </div>
  );
}

/** "saved 12, review 3" (gloves: "male: styles 4, review 2 · female: ...") */
function formatCounts(counts: unknown): string {
  if (!counts || typeof counts !== 'object') return '';
  return Object.entries(counts as Record<string, unknown>)
    .map(([key, value]) =>
      typeof value === 'object' && value !== null ? `${key}: ${formatCounts(value)}` : `${key} ${String(value)}`,
    )
    .join(typeof Object.values(counts)[0] === 'object' ? ' · ' : ', ');
}

// ---- Review -------------------------------------------------------------------------------------------------------

function ReviewTab({ resource }: { resource: string }) {
  const [items, setItems] = useState<StudioReviewItem[]>();
  const [selected, setSelected] = useState<number | null>(null);
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    const list = await post('studio_review_list').catch(() => []);
    setItems(Array.isArray(list) ? list : []);
  }, []);

  useEffect(() => {
    let open = true;
    post('studio_review_open')
      .then(answer => {
        if (!open) return;
        if (answer.error) setError(answer.error);
        void load();
      })
      .catch(() => setError('callback'));
    return () => {
      open = false;
      send('studio_review_close');
    };
  }, [load]);

  const item = selected === null || !items ? undefined : items[selected];
  const resolved = () => {
    setSelected(null);
    void load();
  };

  if (error) return <Badge tone="danger">{S.errors[error] ?? error}</Badge>;
  return (
    <div className="ap-studio__review">
      <Table<StudioReviewItem>
        label={S.tabs.review}
        rows={items ?? []}
        getKey={(row, index) => `${row.type}:${row.gender}:${index}`}
        selectedKey={item ? `${item.type}:${item.gender}:${selected}` : null}
        onSelect={(_, index) => setSelected(index)}
        maxHeight={260}
        empty={<EmptyState title={items ? S.reviewEmpty : S.loading} />}
        columns={[
          {
            key: 'image',
            header: '',
            width: 56,
            render: row => {
              const src = reviewImageUrl(row, resource);
              return src ? <img className="ap-studio__thumb" src={src} alt="" /> : null;
            },
          },
          { key: 'what', header: S.item, render: row => describeItem(row) },
          { key: 'gender', header: S.gender, width: 70, render: row => row.gender },
          {
            key: 'confidence',
            header: S.confidence,
            width: 90,
            numeric: true,
            render: row => (row.confidence === undefined ? '' : `${Math.round(row.confidence * 100)}%`),
          },
        ]}
      />
      {item && <ReviewDetail key={`${item.type}:${selected}`} item={item} onResolved={resolved} />}
    </div>
  );
}

function ReviewDetail({ item, onResolved }: { item: StudioReviewItem; onResolved: () => void }) {
  const [armsCount, setArmsCount] = useState(0);
  const [drawable, setDrawable] = useState(item.type === 'arms' ? item.drawable : 0);
  const [texture, setTexture] = useState(item.type === 'arms' ? item.texture : 0);
  const [textures, setTextures] = useState(1);
  const [choice, setChoice] = useState<string>(() => initialChoice(item));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    post('studio_review_show', item)
      .then(answer => setArmsCount(answer.arms ?? 0))
      .catch(() => undefined);
  }, [item]);

  // Arms: the live stand-in follows the stepping
  useEffect(() => {
    if (item.type !== 'arms') return;
    post('studio_review_arms', { drawable, texture })
      .then(answer => setTextures(Math.max(answer.textures ?? 1, 1)))
      .catch(() => undefined);
  }, [item.type, drawable, texture]);

  const resolve = async (decision: StudioReviewDecision) => {
    setBusy(true);
    await post('studio_review_resolve', decision).catch(() => ({ ok: false }));
    setBusy(false);
    onResolved();
  };

  const accept = () => {
    switch (item.type) {
      case 'arms':
        return resolve({ type: 'arms', gender: item.gender, top: item.top, drawable, texture });
      case 'glove':
        return resolve({
          type: 'glove',
          gender: item.gender,
          drawable: item.drawable,
          shape: item.shape ?? 0,
          choice: choice === 'new' ? 'new' : choice === 'none' ? false : Number(choice),
        });
      case 'family':
        return resolve({
          type: 'family',
          gender: item.gender,
          drawable: item.drawable,
          choice: choice === 'none' ? false : Number(choice),
        });
      case 'layering':
        return resolve({
          type: 'layering',
          gender: item.gender,
          top: item.top,
          mode: choice as 'closed' | 'open',
          clipsWith: item.clipsWith,
        });
      case 'piece':
        return resolve({
          type: 'piece',
          gender: item.gender,
          kind: item.kind,
          id: item.id,
          drawable: item.drawable,
          texture: item.texture,
        });
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (item.type !== 'arms' || busy) return;
    const count = Math.max(armsCount, 1);
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const step = event.key === 'ArrowLeft' ? -1 : 1;
      setDrawable(current => (current + step + count) % count);
      setTexture(0);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const step = event.key === 'ArrowDown' ? -1 : 1;
      setTexture(current => (current + step + textures) % textures);
    } else if (event.key === 'Enter') {
      void accept();
    } else return;
    event.preventDefault();
  };

  const recapture = () => {
    if (item.type !== 'piece') return;
    const piece: StudioPiece = {
      gender: item.gender,
      kind: item.kind,
      id: item.id,
      drawable: item.drawable,
      texture: item.texture,
    };
    send('studio_run', { scope: 'all', steps: { thumbnails: true }, pieces: [piece] });
  };

  return (
    <div className="ap-studio__detail" tabIndex={0} onKeyDown={onKeyDown} autoFocus={item.type === 'arms'}>
      <strong>{describeItem(item)}</strong>
      {item.type === 'arms' && (
        <>
          <span>
            {S.arms}: {drawable} / {Math.max(armsCount - 1, 0)} · {S.texture}: {texture} / {textures - 1}
          </span>
          <KeyBar
            items={[
              { keys: ['←', '→'], label: S.arms },
              { keys: ['↑', '↓'], label: S.texture },
              { keys: ['Enter'], label: S.accept },
            ]}
          />
        </>
      )}
      {(item.type === 'glove' || item.type === 'family' || item.type === 'layering') && (
        <SelectField label={S.decision} options={choiceOptions(item)} value={choice} onChange={setChoice} />
      )}
      <div className="ap-studio__line">
        <Button variant="primary" onClick={() => void accept()} loading={busy}>
          {item.type === 'piece' ? S.confirmEmpty : S.accept}
        </Button>
        {item.type === 'piece' && (
          <Button variant="secondary" onClick={recapture}>
            {S.captureAgain}
          </Button>
        )}
      </div>
    </div>
  );
}

function initialChoice(item: StudioReviewItem): string {
  if (item.type === 'glove') return item.style ? String(item.style) : 'new';
  if (item.type === 'family') return String(item.family);
  if (item.type === 'layering') return item.mode;
  return '';
}

function choiceOptions(item: StudioReviewItem): SelectOption<string>[] {
  if (item.type === 'glove') {
    return [
      ...item.styles.map((name, index) => ({ value: String(index + 1), label: name })),
      { value: 'new', label: S.newStyle },
      { value: 'none', label: S.notAGlove },
    ];
  }
  if (item.type === 'family') {
    return [
      ...item.families.map((name, index) => ({ value: String(index + 1), label: name })),
      { value: 'none', label: S.noFamily },
    ];
  }
  return [
    { value: 'closed', label: S.closed },
    { value: 'open', label: S.open },
  ];
}

// ---- Results ------------------------------------------------------------------------------------------------------

function ResultsTab({
  summary,
  running,
  onStarted,
}: {
  summary?: StudioRunSummary;
  running: boolean;
  onStarted: () => void;
}) {
  const [results, setResults] = useState<StudioResults>();
  const [notice, setNotice] = useState<string>();
  // Bumped to load the results again
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    post('studio_results')
      .catch(() => ({}))
      .then(answer => {
        if (live) setResults(answer);
      });
    return () => {
      live = false;
    };
  }, [version]);

  const failures = useMemo(() => parsePieces(summary?.failedPieces ?? []), [summary]);

  const reprocess = async () => {
    const answer = await post('studio_reprocess').catch(() => ({ changed: 0 }));
    setNotice(`${S.reprocessed}: ${answer.changed}`);
    setVersion(current => current + 1);
  };
  const publish = async () => {
    const answer = await post('studio_publish').catch(() => ({ error: 'callback', images: undefined }));
    setNotice(answer.error ? (S.errors[answer.error] ?? answer.error) : `${S.publishing}: ${answer.images ?? 0}`);
    setVersion(current => current + 1);
  };
  const recapture = async () => {
    const answer = await post('studio_run', { scope: 'all', steps: { thumbnails: true }, pieces: failures }).catch(
      () => ({ error: 'callback' }),
    );
    if (answer.error) setNotice(S.errors[answer.error] ?? answer.error);
    else onStarted();
  };

  const counts = (label: string, record?: Partial<Record<StudioGender, Record<string, number>>>) =>
    record && (
      <span className="ap-hint">
        {label}:{' '}
        {Object.entries(record)
          .map(
            ([gender, values]) =>
              `${gender} ${Object.entries(values ?? {})
                .map(([key, value]) => `${key} ${value}`)
                .join(', ')}`,
          )
          .join(' · ')}
      </span>
    );

  return (
    <div className="ap-studio__stack">
      <Table
        label={S.tabs.results}
        rows={results?.slots ?? []}
        getKey={row => `${row.gender}:${row.kind}:${row.id}`}
        maxHeight={300}
        empty={<EmptyState title={results ? S.noResults : S.loading} />}
        columns={[
          { key: 'slot', header: S.slot, render: row => `${row.gender} ${row.kind}:${row.id}` },
          { key: 'images', header: S.images, numeric: true, render: row => row.images },
          { key: 'empty', header: S.withoutImage, numeric: true, render: row => row.empty },
          { key: 'notLoaded', header: S.notLoaded, numeric: true, render: row => row.notLoaded },
          { key: 'scale', header: S.scaled, numeric: true, render: row => row.enlarged + row.reduced },
        ]}
      />
      {counts(S.steps.arms, results?.arms)}
      {counts(S.steps.gloves, results?.gloves)}
      {counts(S.steps.layering, results?.layering)}
      {results?.publish?.mode === 'http' && (
        <span className="ap-hint">
          {`${S.published}: ${results.publish.published ?? 0} / ${(results.slots ?? []).reduce((sum, row) => sum + row.images, 0)}`}
          {results.publish.running ? ` · ${S.publishRunning}` : ''}
        </span>
      )}
      {summary && <SummaryView summary={summary} />}
      {notice && <span className="ap-hint">{notice}</span>}
      <div className="ap-studio__line">
        <Button variant="secondary" onClick={reprocess} disabled={running}>
          {S.reprocess}
        </Button>
        <Button variant="secondary" onClick={recapture} disabled={running || failures.length === 0}>
          {`${S.captureFailures} (${failures.length})`}
        </Button>
        {results?.publish?.mode === 'http' && (
          <Button variant="secondary" onClick={publish} disabled={running || results.publish.running}>
            {S.publish}
          </Button>
        )}
      </div>
    </div>
  );
}
