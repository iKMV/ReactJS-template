import ldap from 'ldapjs';

const LDAP_URL = 'ldap://192.168.1.161:389';
const BASE_DN = 'DC=phoenix,DC=net,DC=ph';
const DOMAIN = 'phoenix.net.ph';

function parseCnFromDn(dn) {
  if (!dn || typeof dn !== "string") return null;
  const match = dn.match(/CN=([^,]+)/i);
  return match ? match[1] : null;
}

export async function authenticateWithLdap({ username, password }) {
  const client = ldap.createClient({
    url: LDAP_URL,
    reconnect: true,
    timeout: 5000,
    connectTimeout: 5000
  });
  const userPrincipalName = `${username}@${DOMAIN}`;
  console.log(`🔍 [LDAP] Attempting bind for ${userPrincipalName}`);
  try {
    // Bind with user credentials
    await new Promise((resolve, reject) => {
      client.bind(userPrincipalName, password, (err) => {
        if (err) {
          console.error('❌ [LDAP] Bind failed:', err.message);
          return reject(new Error('Invalid credentials'));
        }
        resolve();
      });
    });
    console.log('✅ [LDAP] Bind successful');
    // Search for user details
    const searchOpts = {
      filter: `(sAMAccountName=${username})`,
      scope: 'sub',
      attributes: ['*', 'memberOf']
    };
    console.log('🔍 [LDAP] Search options:', JSON.stringify(searchOpts, null, 2));
    const searchResults = await new Promise((resolve, reject) => {
      const results = [];
      const search = client.search(BASE_DN, searchOpts, (err, res) => {
        if (err) {
          console.error('❌ [LDAP] Search error:', err);
          return reject(new Error('Search failed'));
        }
        res.on('searchEntry', (entry) => {
          try {
            const entryObj = entry?.object || entry?.pojo;
            if (entryObj && typeof entryObj === 'object') {
              console.log('✅ [LDAP] Search entry received');
              results.push(entryObj);
              return;
            }

            console.warn('⚠️ [LDAP] Invalid search entry received:', {
              hasObject: Boolean(entry?.object),
              hasPojo: Boolean(entry?.pojo),
              type: entry?.constructor?.name,
            });
          } catch (entryError) {
            console.error('❌ [LDAP] Error processing search entry:', entryError);
          }
        });
        res.on('error', (err) => {
          console.error('❌ [LDAP] Search stream error:', err.message);
          reject(new Error('Search failed'));
        });
        res.on('end', (result) => {
          console.log(`🔍 [LDAP] Search complete. Found ${results.length} entries`);
          if (result && result.status !== 0) {
            console.warn(`⚠️ [LDAP] Search ended with non-zero status: ${result.status}`);
          }
          resolve(results);
        });
      });
    });
    if (!searchResults || searchResults.length === 0) {
      console.warn('⚠️ [LDAP] Bind succeeded but user entry not returned by search. Continuing with minimal user profile.');
      return {
        username,
        displayName: username,
        email: null,
        departmentName: null,
        userLevel: null,
        groups: [],
      };
    }
    const userEntry = searchResults[0];
    if (!userEntry || typeof userEntry !== 'object') {
      console.error('❌ [LDAP] Invalid user entry received:', userEntry);
      return {
        username,
        displayName: username,
        email: null,
        departmentName: null,
        userLevel: null,
        groups: [],
      };
    }
    console.log('🔍 [LDAP] User entry found with keys:', Object.keys(userEntry));
    
    // Safely process memberOf
    let memberOf = [];
    if (userEntry.memberOf) {
      memberOf = Array.isArray(userEntry.memberOf) 
        ? userEntry.memberOf 
        : [userEntry.memberOf];
    }
    console.log('🔍 [LDAP] Member of groups:', memberOf);
    // Process groups safely
    const groups = (memberOf || [])
      .map(dn => parseCnFromDn(dn))
      .filter(Boolean);
    return {
      username: userEntry.sAMAccountName || username,
      displayName: userEntry.displayName || username,
      email: userEntry.mail || null,
      departmentName: userEntry.department || userEntry.departmentName || null,
      userLevel: userEntry.title || userEntry.userLevel || null,
      groups,
    };
  } catch (error) {
    console.error('❌ [LDAP] Authentication error:', error.message);
    throw error;
  } finally {
    client.unbind();
  }
}