import { useState } from 'react'
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from 'react-router'
import { api, type Schemas } from './api/client'
import { LoadStatus } from './api/LoadStatus'
import { useLoaded } from './api/useLoaded'
import { auth, signInWithGoogle, useSession } from './auth'
import { Admins } from './screens/Admins'
import { AddCourse, Course, EditCourse } from './screens/Course'
import { Courses } from './screens/Courses'
import { Button, ErrorAlert } from './ui/forms'
import { Card, List, ListItem, Page, WelcomeScreen } from './ui/layout'

export default function App() {
  const session = useSession()
  if (session === undefined) return <WelcomeScreen>Loading…</WelcomeScreen>
  if (session === null) return <SignIn />
  return <SignedIn key={session.user.id} />
}

function SignIn() {
  // Supabase reports a cancelled or refused sign-in in the address it returns to.
  const [failed, setFailed] = useState(() =>
    /[?#&]error=/.test(window.location.href),
  )
  return (
    <WelcomeScreen>
      <h1>Golf Journal</h1>
      <p>See where your strokes go.</p>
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

function SignedIn() {
  const loaded = useLoaded(loadMe)
  const me = loaded.data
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
        <Route path="/courses" element={<Courses isAdmin={me.is_admin} />} />
        <Route path="/courses/:id" element={<Course isAdmin={me.is_admin} />} />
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

function Home({ me }: { me: Schemas['Me'] }) {
  const navigate = useNavigate()
  return (
    <Page title="Golf Journal">
      <List>
        <ListItem title="Courses" onClick={() => navigate('/courses')} />
        {me.is_admin && (
          <ListItem title="Admins" onClick={() => navigate('/admins')} />
        )}
      </List>
      <Card>Signed in as {me.name}</Card>
      <SignOut />
    </Page>
  )
}

function SignOut() {
  return (
    <Button onClick={() => auth.signOut({ scope: 'local' })}>Sign out</Button>
  )
}
