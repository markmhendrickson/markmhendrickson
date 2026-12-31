import { useState, useEffect, FormEvent } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Helmet } from 'react-helmet-async'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { CheckCircle2, AlertCircle } from 'lucide-react'
import { useLocale } from '@/i18n/LocaleContext'
import { localizePath } from '@/i18n/routing'
import { supportedLocales, localeToLanguageTag } from '@/i18n/config'
import { trackUmamiEvent } from '@/lib/analytics'

interface SurveyData {
  role: string
  ai_usage: string[]
  challenge: string
  crypto: string
  team_size: string
}

export default function NewsletterConfirm() {
  const { locale } = useLocale()
  const pageTitle = 'Newsletter confirmed — Mark Hendrickson'
  const pageDesc = 'Newsletter subscription confirmation and optional interest survey.'
  const canonicalUrl = `https://markmhendrickson.com${localizePath('/newsletter/confirm', locale)}`
  const defaultOgImage = 'https://markmhendrickson.com/images/og-default-1200x630.jpg'
  const ogImageWidth = 1200
  const ogImageHeight = 630

  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const email = searchParams.get('email') || ''

  const [surveyData, setSurveyData] = useState<SurveyData>({
    role: '',
    ai_usage: [],
    challenge: '',
    crypto: '',
    team_size: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    if (!email) {
      navigate(localizePath('/newsletter', locale))
      return
    }
    void fetch('/api/newsletter/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    }).catch(() => {})
  }, [email, navigate, locale])

  const handleCheckboxChange = (value: string) => {
    setSurveyData(prev => ({
      ...prev,
      ai_usage: prev.ai_usage.includes(value)
        ? prev.ai_usage.filter(v => v !== value)
        : [...prev.ai_usage, value]
    }))
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/newsletter/update-survey', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: email,
          survey: surveyData
        })
      })

      const result = await response.json() as { error?: string }

      if (response.ok) {
        setSuccess(true)
        trackUmamiEvent('newsletter_survey_completed', {
          category: 'engagement',
          label: 'newsletter_survey',
        })
      } else {
        setError(result.error || 'Something went wrong. Please try again.')
      }
    } catch (err) {
      setError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }

  if (success) {
    return (
      <>
        <Helmet>
          <title>{pageTitle}</title>
          <meta name="description" content={pageDesc} />
          <meta name="author" content="Mark Hendrickson" />
          <link rel="canonical" href={canonicalUrl} />
          {supportedLocales.map((altLocale) => (
            <link key={altLocale} rel="alternate" hrefLang={localeToLanguageTag[altLocale]} href={`https://markmhendrickson.com${localizePath('/newsletter/confirm', altLocale)}`} />
          ))}
          <link rel="alternate" hrefLang="x-default" href="https://markmhendrickson.com/newsletter/confirm/" />
          <meta property="og:type" content="website" />
          <meta property="og:title" content={pageTitle} />
          <meta property="og:description" content={pageDesc} />
          <meta property="og:url" content={canonicalUrl} />
          <meta property="og:image" content={defaultOgImage} />
          <meta property="og:image:width" content={String(ogImageWidth)} />
          <meta property="og:image:height" content={String(ogImageHeight)} />
          <meta name="twitter:title" content={pageTitle} />
          <meta name="twitter:description" content={pageDesc} />
          <meta name="twitter:image" content={defaultOgImage} />
          <meta name="twitter:image:width" content={String(ogImageWidth)} />
          <meta name="twitter:image:height" content={String(ogImageHeight)} />
        </Helmet>
        <div className="flex justify-center items-start min-h-content pt-8 pb-4 px-4 md:py-20 md:px-8">
          <div className="max-w-[var(--content-max)] w-full text-center">
            <CheckCircle2 className="w-16 h-16 text-green-600 mx-auto mb-4" />
            <h1 className="text-[28px] font-medium mb-4 tracking-tight">Thank You!</h1>
            <p className="text-[17px] text-muted-foreground dark:text-foreground/80 mb-8">
              Your subscription is confirmed. Check your email for a confirmation message.
            </p>
            <Link to={localizePath('/', locale)}>
              <Button>Return to Home</Button>
            </Link>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <Helmet>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDesc} />
        <meta name="author" content="Mark Hendrickson" />
        <link rel="canonical" href={canonicalUrl} />
        {supportedLocales.map((altLocale) => (
          <link key={altLocale} rel="alternate" hrefLang={localeToLanguageTag[altLocale]} href={`https://markmhendrickson.com${localizePath('/newsletter/confirm', altLocale)}`} />
        ))}
        <link rel="alternate" hrefLang="x-default" href="https://markmhendrickson.com/newsletter/confirm/" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={pageDesc} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={defaultOgImage} />
        <meta property="og:image:width" content={String(ogImageWidth)} />
        <meta property="og:image:height" content={String(ogImageHeight)} />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={pageDesc} />
        <meta name="twitter:image" content={defaultOgImage} />
        <meta name="twitter:image:width" content={String(ogImageWidth)} />
        <meta name="twitter:image:height" content={String(ogImageHeight)} />
      </Helmet>
      <div className="flex justify-center items-center min-h-content pt-8 pb-4 px-4 md:py-20 md:px-8">
        <div className="max-w-[var(--content-max)] w-full">

          <Alert className="mb-6">
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>
              Successfully subscribed! We've sent a confirmation email to <strong>{email}</strong>.
            </AlertDescription>
          </Alert>

          <h2 className="text-[24px] font-medium mb-2 tracking-tight">Optional: Help Us Understand Your Interests</h2>
          <p className="text-[15px] text-foreground mb-8 leading-relaxed">
            These questions help us tailor content to your needs. All responses are optional and stored privately.
          </p>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="role">What best describes your role?</Label>
              <Input
                id="role"
                type="text"
                placeholder="e.g., Founder, Engineer, Product Manager"
                value={surveyData.role}
                onChange={(e) => setSurveyData(prev => ({ ...prev, role: e.target.value }))}
                disabled={loading}
              />
            </div>

            <div className="space-y-2">
              <Label>How do you use AI in your work? (Select all that apply)</Label>
              <div className="space-y-2">
                {['Building AI products', 'Using AI tools for productivity', 'Researching AI capabilities', 'Not currently using AI'].map((option) => (
                <label key={option} className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={surveyData.ai_usage.includes(option)}
                    onChange={() => handleCheckboxChange(option)}
                    disabled={loading}
                    className="w-4 h-4"
                  />
                  <span className="text-sm">{option}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="challenge">What's your biggest challenge with personal data management?</Label>
            <Input
              id="challenge"
              type="text"
              placeholder="e.g., Data fragmentation, Privacy concerns"
              value={surveyData.challenge}
              onChange={(e) => setSurveyData(prev => ({ ...prev, challenge: e.target.value }))}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="crypto">Are you interested in Bitcoin/crypto?</Label>
            <Input
              id="crypto"
              type="text"
              placeholder="e.g., Yes, actively using / Exploring / Not interested"
              value={surveyData.crypto}
              onChange={(e) => setSurveyData(prev => ({ ...prev, crypto: e.target.value }))}
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="team_size">What's your company/team size?</Label>
            <Input
              id="team_size"
              type="text"
              placeholder="e.g., Solo operator, 2-20 people, 21-200 people"
              value={surveyData.team_size}
              onChange={(e) => setSurveyData(prev => ({ ...prev, team_size: e.target.value }))}
              disabled={loading}
            />
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex gap-4">
            <Button type="submit" disabled={loading} className="flex-1">
              {loading ? 'Saving...' : 'Save Responses'}
            </Button>
            <Link to={localizePath('/', locale)}>
              <Button type="button" variant="outline">Skip</Button>
            </Link>
          </div>
        </form>
      </div>
    </div>
    </>
  )
}
