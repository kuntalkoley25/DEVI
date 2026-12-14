package `in`.devijewels.app.ui

import android.app.Application
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import `in`.devijewels.app.data.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.io.File

data class DeviUiState(
    val user: UserProfileResponse? = null,
    val categories: List<CategoryDto> = emptyList(),
    val metalRates: List<MetalRateDto> = emptyList(),
    val featuredProducts: List<ProductSummaryDto> = emptyList(),
    val catalogProducts: List<ProductSummaryDto> = emptyList(),
    val selectedProduct: ProductDetailResponse? = null,
    val cart: CartResponse? = null,
    val wishlist: List<WishlistItemDto> = emptyList(),
    val orders: List<OrderDto> = emptyList(),
    val orderCounts: OrderCountsDto = OrderCountsDto(0, 0, 0, 0),
    val activePromo: String = "FESTIVE2026",
    val giftWrap: Boolean = true,
    val serviceability: ServiceabilityResponse? = null,
    val pendingCheckout: CheckoutInitiateResponse? = null,
    val lastConfirmedOrderNumber: String? = null,
    val loading: Boolean = false,
    val message: String? = null,
    val error: String? = null
)

class DeviViewModel(application: Application) : AndroidViewModel(application) {
    val tokenStore = TokenStore(application.applicationContext)
    private var api: DeviApiService = ApiClient.create(tokenStore)

    private val _state = MutableStateFlow(DeviUiState())
    val state: StateFlow<DeviUiState> = _state.asStateFlow()

    init {
        refreshAll()
    }

    fun resolveImg(path: String?): String = tokenStore.resolveImageUrl(path)

    fun clearAlerts() {
        _state.value = _state.value.copy(message = null, error = null)
    }

    fun updateApiBaseUrl(newUrl: String) {
        viewModelScope.launch {
            tokenStore.saveBaseUrl(newUrl)
            api = ApiClient.create(tokenStore)
            refreshAll()
        }
    }

    fun refreshAll() {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val cats = api.getCategories().categories
                val rates = api.getMetalRates().rates
                val featured = api.getProducts(featured = true).items
                val all = api.getProducts().items
                _state.value = _state.value.copy(
                    categories = cats,
                    metalRates = rates,
                    featuredProducts = featured,
                    catalogProducts = all,
                    loading = false
                )
                if (tokenStore.cachedToken != null) {
                    refreshUserScopedData()
                }
            } catch (e: Exception) {
                _state.value = _state.value.copy(
                    loading = false,
                    error = "Unable to reach DEVI Atelier API (${tokenStore.cachedBaseUrl}): ${e.localizedMessage}"
                )
            }
        }
    }

    fun refreshUserScopedData() {
        viewModelScope.launch {
            try {
                val me = api.getMe()
                val cart = api.getCart(
                    promo = _state.value.activePromo.ifBlank { null },
                    giftWrap = _state.value.giftWrap
                )
                val wl = api.getWishlist().items
                val ords = api.getOrders()
                _state.value = _state.value.copy(
                    user = me,
                    cart = cart,
                    wishlist = wl,
                    orders = ords.orders,
                    orderCounts = ords.counts
                )
            } catch (_: Exception) {
                // Token might be expired or cleared
            }
        }
    }

    fun filterCatalog(
        category: String? = null,
        purity: String? = null,
        occasion: String? = null,
        search: String? = null
    ) {
        viewModelScope.launch {
            try {
                val items = api.getProducts(
                    category = category,
                    purity = purity,
                    occasion = occasion,
                    search = search
                ).items
                _state.value = _state.value.copy(catalogProducts = items)
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }

    fun loadProductDetail(slug: String) {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val detail = api.getProduct(slug)
                _state.value = _state.value.copy(selectedProduct = detail, loading = false)
            } catch (e: Exception) {
                _state.value = _state.value.copy(loading = false, error = e.localizedMessage)
            }
        }
    }

    fun sendOtp(identifier: String, onSent: () -> Unit) {
        viewModelScope.launch {
            try {
                api.sendOtp(SendOtpRequest(identifier))
                _state.value = _state.value.copy(message = "Verification OTP sent.")
                onSent()
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }

    fun verifyOtp(identifier: String, otp: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val res = api.verifyOtp(VerifyOtpRequest(identifier, otp))
                tokenStore.saveToken(res.accessToken)
                refreshUserScopedData()
                _state.value = _state.value.copy(loading = false, message = "Welcome, ${res.user.name}")
                onSuccess()
            } catch (e: Exception) {
                _state.value = _state.value.copy(loading = false, error = "Invalid or unregistered account")
            }
        }
    }

    fun registerAccount(name: String, phone: String, email: String?, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val res = api.register(RegisterRequest(name, phone, email?.ifBlank { null }, password))
                tokenStore.saveToken(res.accessToken)
                refreshUserScopedData()
                _state.value = _state.value.copy(loading = false, message = "Account created! Welcome, ${res.user.name}")
                onSuccess()
            } catch (e: Exception) {
                _state.value = _state.value.copy(loading = false, error = e.localizedMessage ?: "Registration failed")
            }
        }
    }

    fun loginWithPassword(identifier: String, password: String, onSuccess: () -> Unit) {
        viewModelScope.launch {
            _state.value = _state.value.copy(loading = true, error = null)
            try {
                val res = api.loginWithPassword(PasswordLoginRequest(identifier, password))
                tokenStore.saveToken(res.accessToken)
                refreshUserScopedData()
                _state.value = _state.value.copy(loading = false, message = "Welcome back, ${res.user.name}")
                onSuccess()
            } catch (e: Exception) {
                _state.value = _state.value.copy(loading = false, error = "Invalid credentials or account not registered")
            }
        }
    }

    fun logout(onDone: () -> Unit) {
        viewModelScope.launch {
            tokenStore.saveToken(null)
            _state.value = _state.value.copy(
                user = null,
                cart = null,
                wishlist = emptyList(),
                orders = emptyList()
            )
            onDone()
        }
    }

    fun addToCart(variantId: String, quantity: Int = 1, onRequireLogin: () -> Unit) {
        if (tokenStore.cachedToken == null) {
            onRequireLogin()
            return
        }
        viewModelScope.launch {
            try {
                val updated = api.addToCart(AddToCartRequest(variantId, quantity))
                _state.value = _state.value.copy(
                    cart = updated,
                    message = "Added creation to Shopping Bag"
                )
                refreshUserScopedData()
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }

    fun updateCartItem(itemId: String, qty: Int) {
        viewModelScope.launch {
            try {
                val updated = api.updateCartQty(
                    itemId,
                    UpdateCartQtyRequest(qty),
                    promo = _state.value.activePromo.ifBlank { null },
                    giftWrap = _state.value.giftWrap
                )
                _state.value = _state.value.copy(cart = updated)
                refreshUserScopedData()
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }

    fun setBagOptions(promo: String, giftWrap: Boolean) {
        _state.value = _state.value.copy(activePromo = promo, giftWrap = giftWrap)
        viewModelScope.launch {
            try {
                val updated = api.getCart(promo = promo.ifBlank { null }, giftWrap = giftWrap)
                _state.value = _state.value.copy(cart = updated)
            } catch (_: Exception) {}
        }
    }

    fun toggleWishlist(productId: String, onRequireLogin: () -> Unit) {
        if (tokenStore.cachedToken == null) {
            onRequireLogin()
            return
        }
        viewModelScope.launch {
            try {
                val saved = _state.value.wishlist.any { it.productId == productId }
                if (saved) {
                    api.removeFromWishlist(productId)
                } else {
                    api.addToWishlist(WishlistToggleRequest(productId))
                }
                refreshUserScopedData()
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }

    fun checkPincode(pincode: String) {
        viewModelScope.launch {
            try {
                val res = api.checkServiceability(pincode)
                _state.value = _state.value.copy(serviceability = res, error = null)
            } catch (_: Exception) {
                _state.value = _state.value.copy(
                    serviceability = null,
                    error = "Please enter a valid 6-digit Indian PIN code."
                )
            }
        }
    }

    fun initiateCheckout(addressId: String?, panIfNeeded: String?, onReady: (CheckoutInitiateResponse) -> Unit) {
        viewModelScope.launch {
            try {
                if (!panIfNeeded.isNullOrBlank()) {
                    api.verifyPan(PanKycRequest(panIfNeeded.trim()))
                }
                val res = api.initiateCheckout(
                    CheckoutInitiateRequest(
                        addressId = addressId,
                        promoCode = _state.value.cart?.summary?.appliedPromo,
                        giftWrap = _state.value.giftWrap
                    )
                )
                _state.value = _state.value.copy(pendingCheckout = res)
                onReady(res)
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage ?: "Checkout initiation failed")
            }
        }
    }

    fun verifyPayment(order: CheckoutInitiateResponse, onConfirmed: () -> Unit) {
        viewModelScope.launch {
            try {
                val paymentId = "pay_android_${System.currentTimeMillis()}"
                val verified = api.verifyCheckout(
                    CheckoutVerifyRequest(
                        orderId = order.orderId,
                        razorpayOrderId = order.razorpayOrderId,
                        razorpayPaymentId = paymentId,
                        sandboxConfirm = true
                    )
                )
                _state.value = _state.value.copy(
                    pendingCheckout = null,
                    lastConfirmedOrderNumber = verified.orderNumber,
                    message = "Order ${verified.orderNumber} confirmed!"
                )
                refreshUserScopedData()
                onConfirmed()
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage ?: "Payment verification failed")
            }
        }
    }

    fun filterOrders(status: String, search: String?) {
        viewModelScope.launch {
            try {
                val res = api.getOrders(status = status, search = search?.ifBlank { null })
                _state.value = _state.value.copy(orders = res.orders, orderCounts = res.counts)
            } catch (_: Exception) {}
        }
    }

    fun saveInvoiceToDownloads(context: Context, orderId: String, orderNumber: String) {
        viewModelScope.launch {
            try {
                val body = api.downloadInvoice(orderId)
                val cleanNum = orderNumber.replace("#", "")
                val outFile = File(context.cacheDir, "DEVI-Invoice-$cleanNum.pdf")
                outFile.writeBytes(body.bytes())
                Toast.makeText(
                    context,
                    "GST Invoice saved: ${outFile.name} (${outFile.length() / 1024} KB)",
                    Toast.LENGTH_LONG
                ).show()
            } catch (e: Exception) {
                Toast.makeText(context, "Could not download invoice: ${e.message}", Toast.LENGTH_SHORT).show()
            }
        }
    }

    fun bookBespoke(productId: String?, city: String, date: String, notes: String) {
        viewModelScope.launch {
            try {
                val u = _state.value.user
                api.bookAppointment(
                    BespokeAppointmentRequest(
                        customerName = u?.name ?: "DEVI Patron",
                        customerPhone = u?.phone ?: "",
                        productId = productId,
                        preferredDate = date,
                        atelierCity = city,
                        notes = notes
                    )
                )
                _state.value = _state.value.copy(message = "Private Atelier appointment confirmed!")
            } catch (e: Exception) {
                _state.value = _state.value.copy(error = e.localizedMessage)
            }
        }
    }
}
