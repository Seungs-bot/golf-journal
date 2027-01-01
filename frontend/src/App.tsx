import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { api } from './api/client'
import { useLoaded } from './api/useLoaded'
import { rememberedMe, rememberMe, signInWithGoogle, useUserId } from './auth'
import { Admins } from './screens/Admins'
import { MyClubSet } from './screens/ClubSet'
import { AddCourse, Course, EditCourse } from './screens/Course'
import { Courses } from './screens/Courses'
import { Home } from './screens/Home'
import { hasUnsyncedRounds, PhoneRounds } from './screens/phoneRounds'
import { Round } from './screens/Round'
import { SignOut } from './screens/SignOut'
import { ChooseCourse, StartRound } from './screens/StartRound'
import { PhoneRoundsContext } from './screens/usePhoneRounds'
import { Button, ErrorAlert } from './ui/forms'
import { Page, WelcomeScreen } from './ui/layout'
import { LoadStatus } from './ui/LoadStatus'

export default function App() {
  const userId = useUserId()
  if (userId === undefined) return <WelcomeScreen>Loading…</WelcomeScreen>
  if (userId === null) return <SignIn />
  return <SignedIn key={userId} userId={userId} />
}

function SignIn() {
  // Supabase reports a cancelled or refused sign-in in the address it returns to.
  const [failed, setFailed] = useState(() =>
    /[?#&]error=/.test(window.location.href),
  )
  const [hasUnsynced, setHasUnsynced] = useState(false)
  useEffect(() => {
    hasUnsyncedRounds().then(setHasUnsynced, () => undefined)
  }, [])
  return (
    <WelcomeScreen>
      <h1>Golf Journal</h1>
      <p>See where your strokes go.</p>
      {hasUnsynced && (
        <p>
          Some holes are not synced yet. They are safe on this phone, and sync once
          you sign in with the same account.
        </p>
      )}
      {failed && (
        <ErrorAlert>Sign-in did not work. Please try again.</ErrorAlert>
      )}
      <Button
        look="main"
        onClick={() => signInWithGoogle().catch(() => setFailed(true))}
      >
        Sign in with Google
      </Button>
    </WelcomeScreen>
  )
}

const loadMe = () => api.GET('/me')

function SignedIn({ userId }: { userId: string }) {
  const [phone] = useState(() => new PhoneRounds(userId))
  useEffect(() => phone.start(), [phone])
  return (
    <PhoneRoundsContext value={phone}>
      <Screens userId={userId} />
    </PhoneRoundsContext>
  )
}

function Screens({ userId }: { userId: string }) {
  const loaded = useLoaded(loadMe)
  const [remembered] = useState(rememberedMe)
  useEffect(() => {
    if (loaded.data) rememberMe(loaded.data)
  }, [loaded.data])
  const me =
    loaded.data ?? (remembered?.id === userId ? remembered : undefined)
  if (!me) {
    return (
      <Page title="Golf Journal">
        <LoadStatus loaded={loaded} failure="Your details could not be loaded." />
        <SignOut />
      </Page>
    )
  }
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home me={me} />} />
        <Route path="/club-set" element={<MyClubSet />} />
        <Route path="/courses" element={<Courses isAdmin={me.is_admin} />} />
        <Route path="/courses/:id" element={<Course isAdmin={me.is_admin} />} />
        <Route path="/rounds/new" element={<ChooseCourse />} />
        <Route path="/rounds/new/:id" element={<StartRound />} />
        {/* One route, so that moving between holes does not load the Round again. */}
        <Route path="/rounds/:id/:part?" element={<Round />} />
        {/* Only hides the screens. The API is what stops anyone else. */}
        {me.is_admin && (
          <>
            <Route path="/courses/new" element={<AddCourse />} />
            <Route path="/courses/:id/edit" element={<EditCourse />} />
            <Route path="/admins" element={<Admins />} />
          </>
        )}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
