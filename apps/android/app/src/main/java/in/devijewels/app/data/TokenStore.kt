package `in`.devijewels.app.data

import android.content.Context
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking

private val Context.deviPrefs by preferencesDataStore(name = "devi_auth_prefs")

class TokenStore(private val context: Context) {
    companion object {
        private val KEY_TOKEN = stringPreferencesKey("access_token")
        private val KEY_BASE_URL = stringPreferencesKey("api_base_url")
        const val DEFAULT_BASE_URL = "http://10.0.2.2:4000"
    }

    @Volatile
    var cachedToken: String? = null
        private set

    @Volatile
    var cachedBaseUrl: String = DEFAULT_BASE_URL
        private set

    init {
        runBlocking {
            val prefs = context.deviPrefs.data.first()
            cachedToken = prefs[KEY_TOKEN]
            cachedBaseUrl = prefs[KEY_BASE_URL] ?: DEFAULT_BASE_URL
        }
    }

    suspend fun saveToken(token: String?) {
        cachedToken = token
        context.deviPrefs.edit { prefs ->
            if (token != null) prefs[KEY_TOKEN] = token else prefs.remove(KEY_TOKEN)
        }
    }

    suspend fun saveBaseUrl(url: String) {
        val clean = url.trim().trimEnd('/')
        cachedBaseUrl = clean
        context.deviPrefs.edit { prefs ->
            prefs[KEY_BASE_URL] = clean
        }
    }

    fun resolveImageUrl(path: String?): String {
        if (path.isNullOrBlank()) return "$cachedBaseUrl/images/adora-choker-1.jpg"
        if (path.startsWith("http")) return path
        return "$cachedBaseUrl$path"
    }
}
