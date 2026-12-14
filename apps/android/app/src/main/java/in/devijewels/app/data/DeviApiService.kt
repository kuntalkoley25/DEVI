package `in`.devijewels.app.data

import okhttp3.ResponseBody
import retrofit2.http.*

interface DeviApiService {
    @POST("auth/send-otp")
    suspend fun sendOtp(@Body body: SendOtpRequest): SendOtpResponse

    @POST("auth/verify-otp")
    suspend fun verifyOtp(@Body body: VerifyOtpRequest): AuthResponse

    @POST("auth/register")
    suspend fun register(@Body body: RegisterRequest): AuthResponse

    @POST("auth/login")
    suspend fun loginWithPassword(@Body body: PasswordLoginRequest): AuthResponse

    @GET("users/me")
    suspend fun getMe(): UserProfileResponse

    @PUT("users/me/addresses")
    suspend fun upsertAddress(@Body body: AddressInput): Map<String, Any>

    @PATCH("users/me/kyc")
    suspend fun verifyPan(@Body body: PanKycRequest): Map<String, Any>

    @GET("categories")
    suspend fun getCategories(): CategoriesResponse

    @GET("metal-rates/current")
    suspend fun getMetalRates(): MetalRatesResponse

    @GET("products")
    suspend fun getProducts(
        @Query("category") category: String? = null,
        @Query("purity") purity: String? = null,
        @Query("occasion") occasion: String? = null,
        @Query("search") search: String? = null,
        @Query("featured") featured: Boolean? = null
    ): ProductsResponse

    @GET("products/{slug}")
    suspend fun getProduct(@Path("slug") slug: String): ProductDetailResponse

    @GET("cart")
    suspend fun getCart(
        @Query("promo") promo: String? = null,
        @Query("giftWrap") giftWrap: Boolean = true
    ): CartResponse

    @POST("cart/items")
    suspend fun addToCart(@Body body: AddToCartRequest): CartResponse

    @PATCH("cart/items/{id}")
    suspend fun updateCartQty(
        @Path("id") itemId: String,
        @Body body: UpdateCartQtyRequest,
        @Query("promo") promo: String? = null,
        @Query("giftWrap") giftWrap: Boolean = true
    ): CartResponse

    @GET("wishlist")
    suspend fun getWishlist(): WishlistResponse

    @POST("wishlist")
    suspend fun addToWishlist(@Body body: WishlistToggleRequest): Map<String, Any>

    @DELETE("wishlist/{productId}")
    suspend fun removeFromWishlist(@Path("productId") productId: String): Map<String, Any>

    @GET("shipping/serviceability")
    suspend fun checkServiceability(@Query("pincode") pincode: String): ServiceabilityResponse

    @POST("checkout/initiate")
    suspend fun initiateCheckout(@Body body: CheckoutInitiateRequest): CheckoutInitiateResponse

    @POST("checkout/verify")
    suspend fun verifyCheckout(@Body body: CheckoutVerifyRequest): CheckoutVerifyResponse

    @GET("orders")
    suspend fun getOrders(
        @Query("status") status: String = "all",
        @Query("search") search: String? = null
    ): OrdersResponse

    @Streaming
    @GET("orders/{id}/invoice")
    suspend fun downloadInvoice(@Path("id") orderId: String): ResponseBody

    @POST("appointments")
    suspend fun bookAppointment(@Body body: BespokeAppointmentRequest): Map<String, Any>
}
