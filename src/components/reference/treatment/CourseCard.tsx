/**
 * What a course of a therapy or procedure is like, at a glance: how many
 * sessions (or weeks) as marks to count, how often, and what happens in one
 * session from start to end. The marks are the record's own range: solid to
 * its low end, in outline to its high end, never a scale it does not give.
 * Server-rendered; the marks are decoration of the words beside them.
 */

import type { CourseModel } from "@/domains/visual/treatment-visuals";
import type { CourseFigure } from "@/domains/visual/treatment-guide";

const UNIT_WORD = { session: "session", week: "week", month: "month" } as const;

function Marks({ figure }: { figure: CourseFigure }) {
  const marks = Array.from({ length: figure.high }, (_, i) => i < figure.low);
  const round = figure.unit === "session";
  return (
    <div aria-hidden className={`flex flex-wrap ${round ? "gap-[7px]" : "gap-2"}`}>
      {marks.map((solid, i) => (
        <span
          key={i}
          className={`${round ? "h-3 w-3 rounded-full" : "h-7 w-9 rounded-[7px]"} ${solid ? "bg-evergreen-600" : "bg-transparent ring-[1.5px] ring-inset ring-evergreen-300"}`}
        />
      ))}
    </div>
  );
}

/** The parts of one session in order: at the start, during, at the end. Sequence, not timing. */
function SessionParts({ parts }: { parts: CourseModel["session"] }) {
  return (
    <ol className="mt-4 grid gap-0">
      {parts.map((p, i) => (
        <li key={p.id} className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 pb-4 last:pb-0">
          {i < parts.length - 1 && <span aria-hidden className="absolute left-[9px] top-5 h-[calc(100%-1.25rem)] w-px bg-evergreen-200" />}
          <span aria-hidden className="relative mt-1 h-[18px] w-[18px] rounded-full bg-white ring-[1.5px] ring-evergreen-600">
            <span className="absolute inset-[5px] rounded-full bg-evergreen-600" />
          </span>
          <p className="text-[15px] leading-snug text-label-primary">
            <span className="font-semibold">{p.title}.</span> <span className="text-label-secondary">{p.detail}</span>
          </p>
        </li>
      ))}
    </ol>
  );
}

export function CourseCard({ course, figure, therapyLike }: { course: CourseModel; figure: CourseFigure | null; /** Therapies list how they are offered (in person, group…); a procedure's "format" is its equipment. */ therapyLike: boolean }) {
  const session = course.session.length >= 2 ? course.session : [];
  const rhythm = course.frequency && (!figure || !figure.text.toLowerCase().includes(course.frequency.split(/[,;( ]/)[0].toLowerCase())) ? course.frequency : null;
  if (!figure && !course.length && !rhythm && session.length === 0 && !course.sessionLength) return null;
  return (
    <section aria-labelledby="course-card-title" className="rounded-[26px] bg-white p-6 ring-1 ring-separator shadow-[0_1px_2px_rgba(74,67,54,0.05),0_12px_32px_rgba(74,67,54,0.06)] sm:p-7">
      <h2 id="course-card-title" data-heading="sans" className="hp-eyebrow">
        A typical course
      </h2>
      {(figure || course.length) && (
        <div className="mt-5">
          {figure && <Marks figure={figure} />}
          <p className={`hp-figures text-[19px] font-semibold leading-snug text-label-primary ${figure ? "mt-3.5" : ""}`}>{figure ? figure.text.charAt(0).toUpperCase() + figure.text.slice(1) : course.length}</p>
          {rhythm && <p className="mt-1 text-[15px] leading-snug text-label-secondary">{rhythm}</p>}
          {figure && figure.low !== figure.high && (
            <p className="mt-2 text-[13px] text-label-tertiary">
              Each mark is one {UNIT_WORD[figure.unit]}; outlined marks show the upper end of the range.
            </p>
          )}
        </div>
      )}
      {(session.length > 0 || course.sessionLength) && (
        <div className={figure || course.length ? "mt-6 border-t border-separator pt-5" : "mt-5"}>
          <p className="text-[14px] font-semibold text-label-primary">
            One session{course.sessionLength ? <span className="font-normal text-label-secondary"> · {course.sessionLength}</span> : null}
          </p>
          {session.length > 0 && <SessionParts parts={session} />}
        </div>
      )}
      {therapyLike && course.formats.length > 0 && (
        <p className="mt-5 border-t border-separator pt-4 text-[14.5px] leading-snug text-label-secondary">
          <span className="font-semibold text-label-primary">Offered </span>
          {course.formats.map((f, i) => (i === 0 ? f.toLowerCase().replace(/^in-person/, "in person") : f.toLowerCase())).join(" · ")}
        </p>
      )}
    </section>
  );
}
