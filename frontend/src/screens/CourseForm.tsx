import { useEffect, useState } from 'react'
import type { Schemas } from '../api/client'
import { Button, ErrorAlert, Field, SelectField } from '../ui/forms'
import { Card, Table, TableRow } from '../ui/layout'

type SavedCourse = Schemas['SavedCourse']

/** What is typed so far. Numbers stay text until saved, and the API checks them. */
interface Draft {
  name: string
  holeCount: number
  /** Always 18, so that a change to 9 holes and back loses nothing. */
  holes: { par: string; strokeIndex: string }[]
  tees: DraftTee[]
}

interface DraftTee {
  /** Tells the Tees on the screen apart. */
  key: string
  /** The saved Tee it edits. */
  id?: string
  name: string
  men: DraftRatings
  women: DraftRatings
}

interface DraftRatings {
  courseRating: string
  slopeRating: string
}

const GENDERS = [
  { gender: 'men', heading: 'Men' },
  { gender: 'women', heading: 'Women' },
] as const

/** All the details of a Course. Problems found when saving are shown beside their fields. */
export function CourseForm({
  course,
  save,
  onSaved,
  onCancel,
}: {
  /** Leave out for a new Course. */
  course?: SavedCourse
  save: (details: Schemas['CourseDetails']) => Promise<{
    data?: SavedCourse
    error?: Schemas['HTTPValidationError']
  }>
  onSaved: (course: SavedCourse) => void
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(() => toDraft(course))
  const [saving, setSaving] = useState(false)
  /** Why saving failed, if not because of the details. */
  const [failure, setFailure] = useState<string>()
  /** What is wrong, by place, such as `holes.6.stroke_index`. */
  const [problems, setProblems] = useState<Record<string, string>>({})
  const hasProblems = Object.keys(problems).length > 0

  useEffect(() => {
    document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [problems])

  const submit = async () => {
    setSaving(true)
    setFailure(undefined)
    setProblems({})
    try {
      const { data, error } = await save(toDetails(draft))
      if (data) return onSaved(data)
      const detail: Schemas['ValidationError'][] | string | undefined =
        error?.detail
      if (Array.isArray(detail)) {
        setProblems(
          Object.fromEntries(
            detail.map(({ loc, msg }) => [loc.slice(1).join('.'), msg]),
          ),
        )
      } else {
        // Other refusals are text, such as that only an Admin can do this.
        setFailure(detail ?? 'The Course could not be saved. Please try again.')
      }
    } catch {
      // No answer came, so it may have been saved. Adding it again would make a second Course.
      setFailure(
        course
          ? 'The Course could not be saved. Please try again.'
          : 'The connection failed, so the Course may or may not be saved. Look for it in the list of Courses before you save again.',
      )
    }
    setSaving(false)
  }

  const setHole = (index: number, change: Partial<Draft['holes'][number]>) =>
    setDraft({ ...draft, holes: replaced(draft.holes, index, change) })
  const setTee = (index: number, change: Partial<DraftTee>) =>
    setDraft({ ...draft, tees: replaced(draft.tees, index, change) })
  const removeTee = (index: number) => {
    setDraft({ ...draft, tees: draft.tees.filter((_, i) => i !== index) })
    // The places of the Tees after it have changed.
    setProblems({})
  }

  return (
    <>
      <Card>
        <Field
          label="Name"
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          error={problems.name}
        />
        <SelectField
          label="Holes"
          value={draft.holeCount}
          onChange={(event) => {
            setDraft({ ...draft, holeCount: Number(event.target.value) })
            // Some may be about holes that are no longer shown.
            setProblems({})
          }}
        >
          <option>9</option>
          <option>18</option>
        </SelectField>
      </Card>

      <Card title="Holes">
        <Table columns={['Hole', 'Par', 'Stroke index']}>
          {draft.holes.slice(0, draft.holeCount).map((hole, i) => (
            <TableRow key={i} name={String(i + 1)}>
              <Field
                label={`Par, hole ${i + 1}`}
                labelHidden
                inputMode="numeric"
                value={hole.par}
                onChange={(event) => setHole(i, { par: event.target.value })}
                error={problems[`holes.${i}.par`]}
              />
              <Field
                label={`Stroke index, hole ${i + 1}`}
                labelHidden
                inputMode="numeric"
                value={hole.strokeIndex}
                onChange={(event) =>
                  setHole(i, { strokeIndex: event.target.value })
                }
                error={problems[`holes.${i}.stroke_index`]}
              />
            </TableRow>
          ))}
        </Table>
      </Card>

      {draft.tees.map((tee, i) => (
        <Card key={tee.key} title={`Tee ${i + 1}`}>
          <Field
            label="Name, such as Blue"
            value={tee.name}
            onChange={(event) => setTee(i, { name: event.target.value })}
            error={problems[`tees.${i}.name`]}
          />
          <p>Leave a row empty if the Course gives no ratings for it.</p>
          <Table columns={['For', 'Course Rating', 'Slope Rating']}>
            {GENDERS.map(({ gender, heading }) => {
              const setRatings = (change: Partial<DraftRatings>) =>
                setTee(i, { [gender]: { ...tee[gender], ...change } })
              return (
                <TableRow key={gender} name={heading}>
                  <Field
                    label={`Course Rating, ${gender}`}
                    labelHidden
                    inputMode="decimal"
                    value={tee[gender].courseRating}
                    onChange={(event) =>
                      setRatings({ courseRating: event.target.value })
                    }
                    error={
                      problems[`tees.${i}.${gender}.course_rating`] ??
                      // Both rows are empty, which is one problem for the whole Tee.
                      (gender === 'men' ? problems[`tees.${i}`] : undefined)
                    }
                  />
                  <Field
                    label={`Slope Rating, ${gender}`}
                    labelHidden
                    inputMode="numeric"
                    value={tee[gender].slopeRating}
                    onChange={(event) =>
                      setRatings({ slopeRating: event.target.value })
                    }
                    error={problems[`tees.${i}.${gender}.slope_rating`]}
                  />
                </TableRow>
              )
            })}
          </Table>
          {draft.tees.length > 1 && (
            <Button onClick={() => removeTee(i)}>Remove this Tee</Button>
          )}
        </Card>
      ))}
      <Button
        onClick={() => setDraft({ ...draft, tees: [...draft.tees, newTee()] })}
      >
        Add another Tee
      </Button>

      {hasProblems && (
        <ErrorAlert>
          Not saved. Correct the details marked in red above.
        </ErrorAlert>
      )}
      {failure && <ErrorAlert>{failure}</ErrorAlert>}
      <Button look="main" disabled={saving} onClick={submit}>
        {saving ? 'Saving…' : 'Save'}
      </Button>
      <Button onClick={onCancel}>Cancel</Button>
    </>
  )
}

const replaced = <T,>(items: T[], index: number, change: Partial<T>): T[] =>
  items.map((item, i) => (i === index ? { ...item, ...change } : item))

const newTee = (): DraftTee => ({
  key: crypto.randomUUID(),
  name: '',
  men: toDraftRatings(),
  women: toDraftRatings(),
})

function toDraft(course?: SavedCourse): Draft {
  return {
    name: course?.name ?? '',
    holeCount: course?.holes.length ?? 18,
    holes: Array.from({ length: 18 }, (_, i) => ({
      par: String(course?.holes[i]?.par ?? ''),
      strokeIndex: String(course?.holes[i]?.stroke_index ?? ''),
    })),
    tees: course?.tees.map(({ id, name, men, women }) => ({
      key: id,
      id,
      name,
      men: toDraftRatings(men),
      women: toDraftRatings(women),
    })) ?? [newTee()],
  }
}

function toDraftRatings(
  ratings?: Schemas['RatingDetails-Output'] | null,
): DraftRatings {
  return {
    courseRating: ratings?.course_rating.toFixed(1) ?? '',
    slopeRating: String(ratings?.slope_rating ?? ''),
  }
}

function toDetails(draft: Draft): Schemas['CourseDetails'] {
  return {
    name: draft.name,
    holes: draft.holes.slice(0, draft.holeCount).map((hole) => ({
      par: toNumber(hole.par),
      stroke_index: toNumber(hole.strokeIndex),
    })),
    tees: draft.tees.map(({ id, name, men, women }) => ({
      id,
      name,
      men: toRatings(men),
      women: toRatings(women),
    })),
  }
}

function toRatings({ courseRating, slopeRating }: DraftRatings) {
  if (!courseRating.trim() && !slopeRating.trim()) return null
  return {
    course_rating: toNumber(courseRating),
    slope_rating: toNumber(slopeRating),
  }
}

/** Some phones type a decimal comma. Anything that is no number becomes one the API rejects. */
const toNumber = (text: string) => Number(text.replace(',', '.'))
