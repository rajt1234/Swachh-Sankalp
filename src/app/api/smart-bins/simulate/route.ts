import { NextResponse } from 'next/server'
import { createServerSupabaseClient } from '@/lib/supabase/server'

export async function POST() {
  try {
    const supabase = await createServerSupabaseClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle()

    if (profileError || !profile || !['admin', 'municipality'].includes(profile.role)) {
      return NextResponse.json({ error: 'Only municipality administrators can run the simulator.' }, { status: 403 })
    }

    const { data, error } = await supabase.rpc('simulate_smart_bin_readings')
    if (error) {
      console.error('Smart-bin simulation failed:', error)
      return NextResponse.json({ error: 'Unable to update simulated smart-bin readings.' }, { status: 500 })
    }

    return NextResponse.json({ updated: data ?? 0 })
  } catch (error) {
    console.error('Smart-bin simulation route error:', error)
    return NextResponse.json({ error: 'Unexpected smart-bin simulation error.' }, { status: 500 })
  }
}
