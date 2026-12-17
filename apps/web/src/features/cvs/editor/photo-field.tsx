import type { CvData, CvSummary } from '@europass/shared';
import { useQuery } from '@tanstack/react-query';
import { ImageUp, UserRound } from 'lucide-react';
import { useRef, useState } from 'react';
import { CheckboxField } from '@/components/forms/fields';
import { FormError } from '@/components/forms/form-error';
import { Button } from '@/components/ui/button';
import { photoQuery } from '@/features/cvs/queries';
import { cvsService } from '@/services/cvs.service';
import { useEditor } from './editor-context';
import { shrinkPhoto } from './shrink-photo';

export function PhotoField() {
  const { cvId, queue, photoVersion, setPhotoVersion } = useEditor();
  const photo = useQuery(photoQuery(cvId, photoVersion));
  const input = useRef<HTMLInputElement>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const change = async (task: () => Promise<CvSummary>) => {
    setIsBusy(true);
    setError(null);
    try {
      await queue.exclusive(async () => {
        const cv = await task();
        queue.revision = cv.revision;
        setPhotoVersion(cv.photoVersion);
      });
    } catch (failure) {
      setError(failure);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-3 sm:col-span-2">
      <div className="flex items-center gap-4">
        <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
          {photoVersion && photo.data ? (
            <img src={photo.data} alt="Your photo" className="size-full object-cover" />
          ) : (
            <UserRound aria-hidden className="size-9 text-muted-foreground/60" />
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isBusy}
              onClick={() => input.current?.click()}
            >
              <ImageUp aria-hidden />
              {isBusy ? 'Working' : photoVersion ? 'Replace photo' : 'Add a photo'}
            </Button>
            {photoVersion && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isBusy}
                onClick={() => void change(() => cvsService.removePhoto(cvId))}
              >
                Remove
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            JPEG, PNG or WebP. Your face should be near the middle.
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Photo file"
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Lets the same file be chosen again after an error.
            event.target.value = '';
            if (file) {
              void change(async () => cvsService.uploadPhoto(cvId, await shrinkPhoto(file)));
            }
          }}
        />
      </div>
      <FormError error={error} />
      {photoVersion && (
        <CheckboxField<CvData>
          name="personal.showPhoto"
          label="Show the photo on the CV"
          hint="The ATS-friendly template never shows one."
        />
      )}
    </div>
  );
}
