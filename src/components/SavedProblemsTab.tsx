import { useState, useEffect, useRef, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Bookmark, Trash2, Download, Upload, Search, Clock, Tag, FolderOpen, ExternalLink } from "lucide-react";
import { useToast } from '@/components/ui/use-toast';
import {
  describeDCComponents, exportSavedBackup, readSaved, SAVED_TEXT_MAX, SAVED_TITLE_MAX, type SavedProblem,
} from '@/lib/saved-problems';
import { useSaved } from '@/hooks/useSaved';
import { errorMessage } from '@/lib/utils';

const KIND_LABEL: Record<SavedProblem['kind'], string> = {
  note: 'Note only',
  dc: 'DC Nodal circuit',
  text: 'Snap & Solve text',
};

const CATEGORIES = ['DC', 'Transient', 'RLC', 'AC', 'Mesh', 'Laplace'];

const SavedProblemsTab = ({ onOpen }: { onOpen?: (problem: SavedProblem) => void }) => {
  const { toast } = useToast();
  const saved = useSaved();
  const [loadError, setLoadError] = useState('');
  const [problems, setProblems] = useState<SavedProblem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCategory, setNewCategory] = useState('DC');
  const [showAdd, setShowAdd] = useState(false);
  const [formError, setFormError] = useState('');
  const [backupNote, setBackupNote] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  const exportBackup = () => {
    const blob = new Blob([exportSavedBackup(problems)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `circuit-sage-saved-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupNote(`Exported ${problems.length} saved item${problems.length === 1 ? '' : 's'}.`);
  };

  const importBackup = async (file: File | undefined) => {
    if (!file) return;
    const outcome = await saved.importBackup(await file.text());
    if (outcome.ok === false) {
      setBackupNote(outcome.reason);
    } else {
      await load();
      setBackupNote(`Imported ${outcome.added} item${outcome.added === 1 ? '' : 's'}${outcome.skipped ? `, skipped ${outcome.skipped} already here` : ''}${outcome.invalid ? `, ignored ${outcome.invalid} unreadable` : ''}.`);
    }
    if (importRef.current) importRef.current.value = '';
  };

  const { list } = saved;
  const load = useCallback(async () => {
    try {
      setProblems(await list());
      setLoadError('');
    } catch (error) {
      setProblems([]);
      setLoadError(errorMessage(error));
    }
  }, [list]);
  useEffect(() => { void load(); }, [load]);

  /** Items saved in this browser before signing in. They stay here as well after copying. */
  const inBrowser = saved.inAccount ? readSaved().filter(p => !problems.some(q => q.id === p.id)) : [];
  const copyToAccount = async () => {
    const outcome = await saved.importBackup(exportSavedBackup(inBrowser));
    setBackupNote(outcome.ok === false ? outcome.reason : `Copied ${outcome.added} item${outcome.added === 1 ? '' : 's'} to your account.`);
    await load();
  };

  const addProblem = async () => {
    if (!newTitle.trim() || !newDesc.trim()) {
      setFormError('Enter both a title and the problem text.');
      return;
    }
    const outcome = await saved.save({ title: newTitle, description: newDesc.trim(), category: newCategory, kind: 'note' });
    if (outcome.ok === false) {
      setFormError(outcome.reason);
      return;
    }
    await load();
    setFormError('');
    setNewTitle('');
    setNewDesc('');
    setShowAdd(false);
  };

  const deleteProblem = async (id: string) => {
    const failure = await saved.remove(id);
    if (failure) {
      toast({
        title: 'Not deleted',
        description: failure,
        variant: 'destructive',
      });
      return; // keep the list unchanged so the screen never claims a change that did not happen
    }
    setProblems(current => current.filter(p => p.id !== id));
  };

  const categories = ['all', ...Array.from(new Set(problems.map(p => p.category)))];

  const filtered = problems.filter(p => {
    const q = searchQuery.toLowerCase();
    const matchesSearch = !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q);
    const matchesCategory = filterCategory === 'all' || p.category === filterCategory;
    return matchesSearch && matchesCategory;
  });

  const categoryColors: Record<string, string> = {
    DC: 'bg-primary/10 text-primary border-primary/30',
    Transient: 'bg-accent/10 text-accent border-accent/30',
    RLC: 'bg-success/10 text-success border-success/30',
    AC: 'bg-destructive/10 text-destructive border-destructive/30',
    Mesh: 'bg-secondary text-secondary-foreground border-border',
    Laplace: 'bg-primary/10 text-primary border-primary/30',
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-lg bg-card border border-border">
        <div className="flex items-center justify-between gap-2 mb-2">
          <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-primary" />
            Saved Problems
            <Badge variant="secondary" className="text-[10px]">{problems.length}</Badge>
          </h3>
          <Button
            variant={showAdd ? "secondary" : "outline"}
            size="sm"
            className="text-xs gap-1"
            aria-expanded={showAdd}
            onClick={() => { setShowAdd(!showAdd); setFormError(''); }}
          >
            {showAdd ? 'Cancel' : '+ Add note'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <Button variant="outline" size="sm" className="text-xs gap-1" onClick={exportBackup} disabled={problems.length === 0}>
            <Download className="w-3.5 h-3.5" aria-hidden="true" /> Export backup
          </Button>
          <Button variant="outline" size="sm" className="text-xs gap-1" onClick={() => importRef.current?.click()}>
            <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Import backup
          </Button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden" aria-label="Import saved backup file" onChange={e => void importBackup(e.target.files?.[0])} />
          {backupNote && <span role="status" className="text-xs text-muted-foreground">{backupNote}</span>}
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          {saved.inAccount ? 'Kept in your account.' : 'Kept only in this browser.'} Circuits saved from DC Nodal and text saved from Snap &amp; Solve can be opened again;
          answers are never stored, so each one is solved and checked afresh.
        </p>

        {loadError && <p role="alert" className="text-xs text-destructive mb-4">Your saved items could not be loaded: {loadError}</p>}
        {!loadError && inBrowser.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-4 text-xs text-muted-foreground">
            <span>{inBrowser.length} item{inBrowser.length === 1 ? ' is' : 's are'} saved only in this browser.</span>
            <Button variant="outline" size="sm" className="text-xs" onClick={() => void copyToAccount()}>Copy to my account</Button>
          </div>
        )}

        {showAdd && (
          <form
            className="p-3 rounded-md bg-muted/50 border border-border mb-4 space-y-3"
            onSubmit={e => { e.preventDefault(); void addProblem(); }}
          >
            <Input
              aria-label="Problem title"
              placeholder="Problem title..."
              value={newTitle}
              maxLength={SAVED_TITLE_MAX}
              onChange={e => setNewTitle(e.target.value)}
              className="h-9 text-sm"
            />
            <textarea
              aria-label="Problem text"
              placeholder="Problem description (include values, what to find)..."
              value={newDesc}
              maxLength={SAVED_TEXT_MAX}
              onChange={e => setNewDesc(e.target.value)}
              className="w-full h-20 rounded-md bg-background border border-border p-2 text-sm font-mono text-foreground placeholder:text-muted-foreground resize-y focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Category" className="flex flex-wrap gap-1.5">
                {CATEGORIES.map(cat => (
                  <button
                    type="button"
                    key={cat}
                    aria-pressed={newCategory === cat}
                    onClick={() => setNewCategory(cat)}
                    className={`px-2.5 py-1.5 rounded text-xs border transition-colors ${
                      newCategory === cat
                        ? 'bg-primary/10 border-primary/30 text-primary'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <Button type="submit" size="sm" className="text-xs ml-auto">Save</Button>
            </div>
            {formError && <p role="alert" className="text-xs text-destructive">{formError}</p>}
          </form>
        )}

        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" aria-hidden="true" />
            <Input
              aria-label="Search saved problems"
              placeholder="Search problems..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="h-9 text-sm pl-8"
            />
          </div>
          <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-1">
            {categories.map(cat => (
              <button
                key={cat}
                aria-pressed={filterCategory === cat}
                onClick={() => setFilterCategory(cat)}
                className={`px-2.5 py-1.5 rounded text-xs font-medium border transition-colors ${
                  filterCategory === cat
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-30" aria-hidden="true" />
          <p className="text-sm">No saved problems found</p>
          <p className="text-xs mt-1">
            {problems.length === 0
              ? 'Use “Save circuit” in DC Nodal or “Save problem” in Snap & Solve, or add a note here.'
              : 'Adjust your search or category filter.'}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {filtered.map(problem => (
            <li key={problem.id}>
              <Card className="border-border hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <h4 className="text-sm font-semibold text-foreground truncate">{problem.title}</h4>
                        <Badge variant="outline" className={`text-[10px] shrink-0 ${categoryColors[problem.category] || ''}`}>
                          {problem.category}
                        </Badge>
                      </div>
                      {problem.kind === 'dc' && problem.dcComponents ? (
                        <ul className="text-xs text-muted-foreground font-mono leading-relaxed">
                          {describeDCComponents(problem.dcComponents).map((line, i) => <li key={i}>{line}</li>)}
                        </ul>
                      ) : (
                        <p className="text-xs text-muted-foreground font-mono leading-relaxed whitespace-pre-wrap break-words">
                          {problem.kind === 'text' ? problem.problemText : problem.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {new Date(problem.savedAt).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Tag className="w-3 h-3" aria-hidden="true" />
                          {KIND_LABEL[problem.kind]}
                        </span>
                      </div>
                      {problem.kind !== 'note' && onOpen && (
                        <Button
                          variant="outline"
                          size="sm"
                          className="mt-3 text-xs gap-1.5"
                          onClick={() => onOpen(problem)}
                        >
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          {problem.kind === 'dc' ? 'Open in DC Nodal' : 'Open in Snap & Solve'}
                        </Button>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Delete ${problem.title}`}
                      className="h-10 w-10 p-0 text-destructive/80 hover:text-destructive shrink-0"
                      onClick={() => void deleteProblem(problem.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default SavedProblemsTab;
