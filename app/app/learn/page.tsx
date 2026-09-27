"use client";

import * as React from "react";
import { CheckCircle2, Circle, Clock, Link2, Play, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/session";
import { useKidsVideoState } from "@/lib/kids-videos-store";
import {
  KIDS_VIDEOS,
  KIDS_VIDEO_CATEGORIES,
  formatVideoDuration,
  parseYouTubeId,
  youTubeEmbedUrl,
  youTubeThumbnailUrl,
  type KidsVideo,
  type KidsVideoCategory,
} from "@/lib/data/kids-videos";
import { ExerciseThumb } from "@/components/shared/exercise-media";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type Filter = KidsVideoCategory | "all";

export default function KidsLearnPage() {
  const { clientId } = useSession();
  const store = useKidsVideoState(clientId!);
  const [filter, setFilter] = React.useState<Filter>("all");
  const [playingId, setPlayingId] = React.useState<string | null>(null);
  // null = closed; { lesson } = attaching a link to a seeded lesson; {} = adding a new video.
  const [dialog, setDialog] = React.useState<{ lesson?: KidsVideo } | null>(null);

  const videos = React.useMemo(
    () => [...store.custom, ...KIDS_VIDEOS.map((v) => ({ ...v, youtubeId: store.attached[v.id] ?? v.youtubeId }))],
    [store.custom, store.attached]
  );
  const visible = filter === "all" ? videos : videos.filter((v) => v.category === filter);
  const watchedCount = videos.filter((v) => store.watched.includes(v.id)).length;

  return (
    <div className="space-y-4 px-4 pt-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-display-black text-xl">Kids Learn</h1>
          <p className="mt-1 text-sm text-muted-foreground">Short movement lessons for young athletes — swipe up for the next one.</p>
        </div>
        <Button size="sm" variant="outline" className="shrink-0" onClick={() => setDialog({})}>
          <Plus /> Add video
        </Button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium">
          <span>{watchedCount} of {videos.length} watched</span>
          <span className="flex items-center gap-1 text-muted-foreground"><ShieldCheck className="size-3.5" /> Privacy-enhanced player</span>
        </div>
        <Progress value={videos.length ? (watchedCount / videos.length) * 100 : 0} />
      </div>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <CategoryChip active={filter === "all"} onClick={() => setFilter("all")}>All</CategoryChip>
        {KIDS_VIDEO_CATEGORIES.map((c) => (
          <CategoryChip key={c.value} active={filter === c.value} onClick={() => setFilter(c.value)}>
            <span aria-hidden>{c.emoji}</span> {c.label}
          </CategoryChip>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">No videos in this category yet.</p>
      ) : (
        <div className="-mx-4 h-[calc(100dvh-22rem)] min-h-[440px] snap-y snap-mandatory overflow-y-auto overscroll-contain px-4">
          {visible.map((video) => (
            <ShortCard
              key={video.id}
              video={video}
              playing={playingId === video.id}
              watched={store.watched.includes(video.id)}
              onPlay={() => setPlayingId(video.id)}
              onToggleWatched={() => store.toggleWatched(video.id)}
              onAttach={() => setDialog({ lesson: video })}
              onRemove={() => {
                if (video.isCustom) store.removeCustom(video.id);
                else store.detach(video.id);
                if (playingId === video.id) setPlayingId(null);
              }}
            />
          ))}
        </div>
      )}

      <AddVideoDialog
        state={dialog}
        onClose={() => setDialog(null)}
        onSave={(youtubeId, details) => {
          if (dialog?.lesson) {
            store.attach(dialog.lesson.id, youtubeId);
            toast.success(`Video attached to "${dialog.lesson.title}"`);
          } else if (details) {
            store.addCustom({
              id: `kv_custom_${youtubeId}_${Date.now()}`,
              title: details.title,
              category: details.category,
              ages: [5, 12],
              durationSec: 0,
              description: "Added by a parent or coach.",
              cues: [],
              movementPattern: "isolation",
              youtubeId,
              isCustom: true,
            });
            setFilter("all");
            toast.success("Video added to the feed");
          }
          setDialog(null);
        }}
      />
    </div>
  );
}

function CategoryChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors",
        active ? "border-transparent bg-lime text-lime-foreground" : "border-border bg-card text-muted-foreground"
      )}
    >
      {children}
    </button>
  );
}

function ShortCard({
  video,
  playing,
  watched,
  onPlay,
  onToggleWatched,
  onAttach,
  onRemove,
}: {
  video: KidsVideo;
  playing: boolean;
  watched: boolean;
  onPlay: () => void;
  onToggleWatched: () => void;
  onAttach: () => void;
  onRemove: () => void;
}) {
  const category = KIDS_VIDEO_CATEGORIES.find((c) => c.value === video.category);

  return (
    <section className="flex h-full snap-start snap-always flex-col gap-3 py-2" aria-label={video.title}>
      <div className="relative mx-auto aspect-[9/16] h-full max-h-full min-h-0 max-w-full flex-1 overflow-hidden rounded-3xl bg-charcoal shadow-lg">
        {video.youtubeId && playing ? (
          <iframe
            src={youTubeEmbedUrl(video.youtubeId)}
            title={video.title}
            className="absolute inset-0 size-full"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : video.youtubeId ? (
          // Facade: nothing loads from YouTube until the viewer taps play.
          <button
            type="button"
            onClick={onPlay}
            className="group absolute inset-0 flex items-center justify-center bg-cover bg-center"
            style={{ backgroundImage: `url(${youTubeThumbnailUrl(video.youtubeId)})` }}
            aria-label={`Play ${video.title}`}
          >
            <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />
            <span className="relative flex size-16 items-center justify-center rounded-full bg-white/90 shadow-lg transition-transform group-hover:scale-105">
              <Play className="ml-1 size-7 fill-charcoal text-charcoal" />
            </span>
          </button>
        ) : (
          <div className="absolute inset-0 flex flex-col">
            <ExerciseThumb movementPattern={video.movementPattern} className="h-full rounded-none pb-40" iconClassName="size-24" />
            <div className="absolute inset-x-0 top-3 flex justify-center">
              <Button size="sm" variant="secondary" className="rounded-full shadow" onClick={onAttach}>
                <Link2 /> Attach YouTube Short
              </Button>
            </div>
          </div>
        )}

        {!playing && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 space-y-2 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 pt-16 text-white">
            <div className="flex flex-wrap items-center gap-1.5">
              {category && <Badge variant="lime">{category.emoji} {category.label}</Badge>}
              <Badge className="border-transparent bg-white/20 text-white">Ages {video.ages[0]}–{video.ages[1]}</Badge>
              {video.durationSec > 0 && (
                <span className="flex items-center gap-1 text-[11px] font-semibold text-white/80"><Clock className="size-3" /> {formatVideoDuration(video.durationSec)}</span>
              )}
            </div>
            <h2 className="font-display text-lg font-bold leading-tight">{video.title}</h2>
            <p className="text-xs text-white/80">{video.description}</p>
            {video.cues.length > 0 && (
              <ul className="space-y-0.5 text-xs text-white/90">
                {video.cues.map((cue) => (
                  <li key={cue} className="flex gap-1.5"><span className="text-lime">★</span>{cue}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button variant={watched ? "secondary" : "default"} size="sm" className="flex-1" onClick={onToggleWatched}>
          {watched ? <CheckCircle2 className="text-success" /> : <Circle />}
          {watched ? "Watched" : "Mark as watched"}
        </Button>
        {(video.isCustom || (video.youtubeId && !KIDS_VIDEOS.find((v) => v.id === video.id)?.youtubeId)) && (
          <Button variant="ghost" size="icon" aria-label={video.isCustom ? "Remove video" : "Detach video"} onClick={onRemove}>
            <Trash2 />
          </Button>
        )}
      </div>
    </section>
  );
}

function AddVideoDialog({
  state,
  onClose,
  onSave,
}: {
  state: { lesson?: KidsVideo } | null;
  onClose: () => void;
  onSave: (youtubeId: string, details?: { title: string; category: KidsVideoCategory }) => void;
}) {
  const [url, setUrl] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState<KidsVideoCategory>("movement");
  const [error, setError] = React.useState<string | null>(null);
  const lesson = state?.lesson;

  const reset = () => { setUrl(""); setTitle(""); setCategory("movement"); setError(null); };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = parseYouTubeId(url);
    if (!id) {
      setError("That doesn't look like a YouTube link. Paste a youtube.com/shorts/…, youtu.be/… or watch?v=… URL.");
      return;
    }
    if (!lesson && !title.trim()) {
      setError("Give the video a short title.");
      return;
    }
    onSave(id, lesson ? undefined : { title: title.trim(), category });
    reset();
  };

  return (
    <Dialog open={!!state} onOpenChange={(open) => { if (!open) { reset(); onClose(); } }}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{lesson ? `Attach a video to "${lesson.title}"` : "Add a learning video"}</DialogTitle>
            <DialogDescription>
              Paste a YouTube Short or video link. It plays in YouTube&apos;s privacy-enhanced mode with no unrelated suggestions at the end.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-1.5">
            <Label htmlFor="kids-video-url">YouTube link</Label>
            <Input id="kids-video-url" value={url} onChange={(e) => { setUrl(e.target.value); setError(null); }} placeholder="https://youtube.com/shorts/…" autoFocus />
          </div>

          {!lesson && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="kids-video-title">Title</Label>
                <Input id="kids-video-title" value={title} onChange={(e) => { setTitle(e.target.value); setError(null); }} placeholder="e.g. Skipping rope basics" maxLength={80} />
              </div>
              <div className="space-y-1.5">
                <Label>Category</Label>
                <div className="flex flex-wrap gap-2">
                  {KIDS_VIDEO_CATEGORIES.map((c) => (
                    <CategoryChip key={c.value} active={category === c.value} onClick={() => setCategory(c.value)}>
                      <span aria-hidden>{c.emoji}</span> {c.label}
                    </CategoryChip>
                  ))}
                </div>
              </div>
            </>
          )}

          {error && <p className="text-xs font-medium text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="submit">{lesson ? "Attach video" : "Add to feed"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
