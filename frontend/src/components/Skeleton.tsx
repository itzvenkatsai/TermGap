import React from 'react';

export const SkeletonBlock: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`animate-pulse rounded-lg bg-zinc-200/80 dark:bg-zinc-800/80 ${className}`} />
);

export const ConceptGridSkeleton: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
    {Array.from({ length: 6 }).map((_, idx) => (
      <div key={idx} className="card-surface p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1">
            <SkeletonBlock className="h-4 w-40" />
            <div className="flex gap-2">
              <SkeletonBlock className="h-5 w-20 rounded-full" />
              <SkeletonBlock className="h-5 w-16 rounded-full" />
            </div>
          </div>
          <SkeletonBlock className="h-7 w-16" />
        </div>
        <SkeletonBlock className="h-3.5 w-full" />
        <SkeletonBlock className="h-3.5 w-4/5" />
        <div className="grid grid-cols-3 gap-2 pt-2">
          <SkeletonBlock className="h-8" />
          <SkeletonBlock className="h-8" />
          <SkeletonBlock className="h-8" />
        </div>
      </div>
    ))}
  </div>
);

export const ExplanationSkeleton: React.FC = () => (
  <div className="space-y-5">
    <SkeletonBlock className="h-20 w-full" />
    <SkeletonBlock className="h-20 w-full" />
    <SkeletonBlock className="h-24 w-full" />
    <SkeletonBlock className="h-32 w-full" />
  </div>
);

export const RoadmapSkeleton: React.FC = () => (
  <div className="space-y-4">
    {Array.from({ length: 5 }).map((_, idx) => (
      <div key={idx} className="card-surface p-4 flex items-center gap-4">
        <SkeletonBlock className="h-9 w-9 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonBlock className="h-4 w-48" />
          <SkeletonBlock className="h-3.5 w-3/4" />
        </div>
        <SkeletonBlock className="h-8 w-28" />
      </div>
    ))}
  </div>
);

export const QuizSkeleton: React.FC = () => (
  <div className="card-surface p-6 space-y-5">
    <SkeletonBlock className="h-4 w-32" />
    <SkeletonBlock className="h-6 w-11/12" />
    <div className="space-y-2.5 pt-2">
      {Array.from({ length: 4 }).map((_, idx) => (
        <SkeletonBlock key={idx} className="h-12 w-full" />
      ))}
    </div>
  </div>
);
