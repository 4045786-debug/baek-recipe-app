import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Film,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

export default function AdminVideoStudio({
  recipes,
  initialRecipeId,
  registry,
  hasApiKey,
  onRegistryUpdate,
  onClose,
}) {
  const defaultRecipeId = useMemo(() => {
    if (initialRecipeId) return initialRecipeId;
    const kimchi = recipes.find((r) => r.id === 'eIo2BaE6LxI');
    return kimchi ? kimchi.id : recipes[0]?.id || '';
  }, [initialRecipeId, recipes]);

  const [selectedId, setSelectedId] = useState(defaultRecipeId);
  const [searchQuery, setSearchQuery] = useState('');
  const [modelId, setModelId] = useState('google-flow-veo31');
  const [targetSeconds, setTargetSeconds] = useState(24);
  const [mode, setMode] = useState('dummy');
  const [costApproved, setCostApproved] = useState(false);
  const [forceRegenerate, setForceRegenerate] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [copiedScene, setCopiedScene] = useState(null);
  const [videoVersion, setVideoVersion] = useState(Date.now());

  useEffect(() => {
    if (initialRecipeId) {
      setSelectedId(initialRecipeId);
    }
  }, [initialRecipeId]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return recipes.slice(0, 40);
    return recipes
      .filter(
        (r) =>
          r.id.toLowerCase().includes(q) ||
          (r.title || '').toLowerCase().includes(q) ||
          (r.searchKeywordsKo || '').toLowerCase().includes(q),
      )
      .slice(0, 40);
  }, [recipes, searchQuery]);

  const currentRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedId) || null,
    [recipes, selectedId],
  );
  const entry = registry[selectedId] || null;
  const plan = entry?.plan || null;
  const hasExistingVideo = Boolean(
    entry?.videoUrl && (entry.status === 'generated' || entry.status === 'registered'),
  );

  const handleBuildPlan = async () => {
    if (!selectedId) return;
    setBusyAction('plan');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/videos/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId: selectedId, targetSeconds, modelId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to build CookCut plan');
      onRegistryUpdate(selectedId, data.entry);
      setStatusMsg(
        `CookCut plan ready: ${data.entry.plan.segmentPlan.clipCount} clips (${data.entry.plan.segmentPlan.actualSeconds}s total).`,
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleGenerateVideo = async () => {
    if (!selectedId) return;
    setBusyAction('generate');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipeId: selectedId,
          mode,
          costApproved: mode === 'official' ? costApproved : false,
          force: forceRegenerate,
          targetSeconds,
          modelId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Video generation failed');
      onRegistryUpdate(selectedId, data.entry);
      setVideoVersion(Date.now());
      setForceRegenerate(false);
      setStatusMsg('FFmpeg assembled video with English subtitles. Ready for preview!');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleRegenerateScene = async (sceneIndex) => {
    if (!selectedId) return;
    setBusyAction(`scene-${sceneIndex}`);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/videos/regenerate-scene', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipeId: selectedId,
          sceneIndex,
          mode,
          costApproved: mode === 'official' ? costApproved : false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to regenerate Scene ${sceneIndex}`);
      onRegistryUpdate(selectedId, data.entry);
      setVideoVersion(Date.now());
      setStatusMsg(`Scene ${sceneIndex} regenerated and re-assembled via FFmpeg.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleToggleRegister = async (nextRegistered) => {
    if (!selectedId) return;
    setBusyAction('register');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch('/api/videos/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipeId: selectedId, registered: nextRegistered }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update registration');
      onRegistryUpdate(selectedId, data.entry);
      setStatusMsg(
        nextRegistered
          ? 'Video approved and registered to the recipe page!'
          : 'Video unregistered from the public recipe page.',
      );
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const handleDeleteVideo = async () => {
    if (!selectedId) return;
    setBusyAction('delete');
    setErrorMsg('');
    setStatusMsg('');
    try {
      const res = await fetch(`/api/videos/${selectedId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete video');
      onRegistryUpdate(selectedId, null);
      setStatusMsg('Generated video and workspace files deleted.');
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyAction('');
    }
  };

  const copyText = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScene(key);
      setTimeout(() => setCopiedScene(null), 1600);
    } catch {
      setErrorMsg('Clipboard copy failed.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="AI Video Studio">
      <div className="modal-sheet video-studio-sheet">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Film size={18} color="#ef4452" />
            <h2 className="modal-title">AI Video Studio (CookCut + FFmpeg)</h2>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body video-studio-body">
          {/* Recipe Picker */}
          <div className="studio-section">
            <label className="studio-label">1. Select Recipe</label>
            <input
              type="text"
              className="studio-input"
              placeholder="Search recipe (e.g. Kimchi Fried Rice, eIo2BaE6LxI)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="studio-select"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
            >
              {currentRecipe && !filteredRecipes.some((r) => r.id === currentRecipe.id) && (
                <option value={currentRecipe.id}>
                  {currentRecipe.id} — {currentRecipe.title}
                </option>
              )}
              {filteredRecipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} — {r.title}
                </option>
              ))}
            </select>
          </div>

          {/* Model & Duration */}
          <div className="studio-grid-2">
            <div>
              <label className="studio-label">Video Model</label>
              <select
                className="studio-select"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              >
                <option value="google-flow-veo31">Google Flow / Veo 3.1 (4/6/8s)</option>
                <option value="seedance-2.0">Seedance 2.0 (4-15s)</option>
              </select>
            </div>
            <div>
              <label className="studio-label">Target Length</label>
              <select
                className="studio-select"
                value={targetSeconds}
                onChange={(e) => setTargetSeconds(Number(e.target.value))}
              >
                <option value={16}>16 seconds</option>
                <option value={24}>24 seconds</option>
                <option value={30}>30 seconds</option>
              </select>
            </div>
          </div>

          <div className="studio-actions-row">
            <button
              type="button"
              className="studio-primary-btn"
              onClick={handleBuildPlan}
              disabled={Boolean(busyAction)}
            >
              <Sparkles size={15} />
              {busyAction === 'plan' ? 'Planning...' : 'Generate CookCut Plan & Prompts ($0)'}
            </button>
          </div>

          {errorMsg && <div className="studio-alert error">{errorMsg}</div>}
          {statusMsg && <div className="studio-alert success">{statusMsg}</div>}

          {/* Plan & Prompts */}
          {plan && (
            <>
              <div className="studio-section">
                <div className="studio-section-head">
                  <span className="studio-label">Continuity Bible (Fixed Chef Avatar & Kitchen)</span>
                  <button
                    type="button"
                    className="studio-mini-btn"
                    onClick={() => copyText(plan.continuityBible, 'bible')}
                  >
                    <Copy size={12} />
                    {copiedScene === 'bible' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="studio-bible-box">{plan.continuityBible}</p>
              </div>

              <div className="studio-section">
                <span className="studio-label">
                  Scene Prompts ({plan.segmentPlan.clipCount} clips · {plan.segmentPlan.actualSeconds}s)
                </span>
                <div className="studio-scenes-list">
                  {plan.scenes.map((scene) => (
                    <div key={scene.sceneIndex} className="studio-scene-card">
                      <div className="studio-scene-head">
                        <strong>
                          Scene {scene.sceneIndex} ({scene.start}–{scene.end}s · {scene.seconds}s)
                        </strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="studio-mini-btn"
                            onClick={() => copyText(scene.flowPrompt, scene.sceneIndex)}
                          >
                            <Copy size={12} />
                            {copiedScene === scene.sceneIndex ? 'Copied' : 'Copy Flow'}
                          </button>
                          {hasExistingVideo && (
                            <button
                              type="button"
                              className="studio-mini-btn"
                              disabled={Boolean(busyAction)}
                              onClick={() => handleRegenerateScene(scene.sceneIndex)}
                            >
                              <RefreshCw size={12} />
                              {busyAction === `scene-${scene.sceneIndex}`
                                ? 'Regenerating...'
                                : 'Regenerate'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="studio-scene-meta">
                        <span>Camera: {scene.camera}</span>
                        <span>Subtitle: &ldquo;{scene.subtitleText}&rdquo;</span>
                      </div>
                      <pre className="studio-prompt-pre">{scene.flowPrompt}</pre>
                    </div>
                  ))}
                </div>
              </div>

              {/* Generation Controls + Cost Gate */}
              <div className="studio-section">
                <span className="studio-label">2. Generate & Assemble Video (FFmpeg + Subtitles)</span>
                <div className="studio-mode-box">
                  <div className="studio-mode-row">
                    <label>
                      <input
                        type="radio"
                        name="genMode"
                        value="dummy"
                        checked={mode === 'dummy'}
                        onChange={() => setMode('dummy')}
                      />{' '}
                      Dummy Test Mode ($0.00 · Local FFmpeg)
                    </label>
                    <label>
                      <input
                        type="radio"
                        name="genMode"
                        value="official"
                        checked={mode === 'official'}
                        onChange={() => setMode('official')}
                      />{' '}
                      Official Video API (~${plan.segmentPlan.estimatedCostUsd})
                    </label>
                  </div>

                  {mode === 'official' && (
                    <div className="studio-cost-warning">
                      <ShieldAlert size={15} />
                      <div>
                        <div>
                          Server API Key: <strong>{hasApiKey ? 'Configured' : 'Not Configured'}</strong>{' '}
                          (stored on server `.env` only)
                        </div>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                          <input
                            type="checkbox"
                            checked={costApproved}
                            onChange={(e) => setCostApproved(e.target.checked)}
                          />
                          I approve the estimated API cost (~${plan.segmentPlan.estimatedCostUsd}) for{' '}
                          {plan.segmentPlan.clipCount} clips.
                        </label>
                      </div>
                    </div>
                  )}

                  {hasExistingVideo && (
                    <label className="studio-force-check">
                      <input
                        type="checkbox"
                        checked={forceRegenerate}
                        onChange={(e) => setForceRegenerate(e.target.checked)}
                      />
                      Video already exists ({entry.status}). Allow full overwrite regeneration.
                    </label>
                  )}

                  <button
                    type="button"
                    className="studio-primary-btn"
                    onClick={handleGenerateVideo}
                    disabled={
                      Boolean(busyAction) ||
                      (mode === 'official' && !costApproved) ||
                      (hasExistingVideo && !forceRegenerate)
                    }
                  >
                    <Play size={15} />
                    {busyAction === 'generate'
                      ? 'Running FFmpeg Assembly...'
                      : 'Generate & Assemble Video'}
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Preview & Registration */}
          {hasExistingVideo && (
            <div className="studio-section">
              <div className="studio-section-head">
                <span className="studio-label">
                  3. Preview, Review & Register ({entry.status.toUpperCase()})
                </span>
                <button
                  type="button"
                  className="studio-danger-btn"
                  onClick={handleDeleteVideo}
                  disabled={Boolean(busyAction)}
                >
                  <Trash2 size={13} />
                  Delete
                </button>
              </div>

              <div className="studio-video-preview">
                <video
                  key={`${entry.videoUrl}-${videoVersion}`}
                  src={`${entry.videoUrl}?v=${videoVersion}`}
                  controls
                  playsInline
                  className="studio-video-player"
                />
              </div>

              <div className="studio-actions-row">
                {entry.status === 'registered' ? (
                  <button
                    type="button"
                    className="studio-secondary-btn"
                    onClick={() => handleToggleRegister(false)}
                    disabled={Boolean(busyAction)}
                  >
                    Unregister from Public Page
                  </button>
                ) : (
                  <button
                    type="button"
                    className="studio-approve-btn"
                    onClick={() => handleToggleRegister(true)}
                    disabled={Boolean(busyAction)}
                  >
                    <CheckCircle2 size={15} />
                    Approve & Register to Recipe
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
