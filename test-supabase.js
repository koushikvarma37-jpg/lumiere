const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://sfbrouhfvcyqlkbfugqe.supabase.co', 'sb_publishable_XbJIctHmkjw_g68jL0N3Ew_HGcxDBCb');

async function test() {
    const { data, error } = await supabase.from('users').select('*').limit(1);
    console.log('Data:', data);
    console.log('Error:', error);
}

test();
