package `in`.devijewels.app.data

import com.google.gson.annotations.SerializedName

data class SendOtpRequest(val identifier: String)
data class SendOtpResponse(val sent: Boolean, val identifier: String, val devOtpHint: String?)

data class VerifyOtpRequest(val identifier: String, val otp: String, val name: String? = null)
data class RegisterRequest(val name: String, val phone: String, val email: String? = null, val password: String)
data class PasswordLoginRequest(val identifier: String, val password: String)
data class AuthResponse(val accessToken: String, val refreshToken: String, val user: UserSummary)

data class UserSummary(
    val id: String,
    val name: String,
    val email: String?,
    val phone: String,
    val role: String,
    val tier: String,
    val rewardPoints: Int,
    val memberSince: Int,
    val avatarUrl: String?,
    val panVerified: Boolean,
    val panLast4: String?
)

data class AddressDto(
    val id: String,
    val fullName: String,
    val phone: String,
    val line1: String,
    val line2: String?,
    val city: String,
    val state: String,
    val pincode: String,
    val isDefault: Boolean
)

data class UserStats(
    val totalOrders: Int,
    val activeOrders: Int,
    val wishlistCount: Int,
    val cartCount: Int,
    val appointmentsCount: Int
)

data class UserProfileResponse(
    val id: String,
    val name: String,
    val email: String?,
    val phone: String,
    val role: String,
    val tier: String,
    val rewardPoints: Int,
    val memberSince: Int,
    val avatarUrl: String?,
    val panVerified: Boolean,
    val panLast4: String?,
    val addresses: List<AddressDto>,
    val stats: UserStats
)

data class CategoryDto(
    val id: String,
    val name: String,
    val slug: String,
    val imageUrl: String?
)

data class CategoriesResponse(val categories: List<CategoryDto>)

data class MetalRateDto(
    val id: Int,
    val metalType: String,
    val purity: String,
    val ratePerGram: Double
)

data class MetalRatesResponse(val rates: List<MetalRateDto>)

data class PricingDto(
    val ratePerGram: Double,
    val netWeightG: Double,
    val grossWeightG: Double,
    val metalValue: Double,
    val makingCharges: Double,
    val makingChargeType: String,
    val makingChargeValue: Double,
    val stoneCharge: Double,
    val subtotal: Double,
    val gstAmount: Double,
    val totalWithGst: Double
)

data class VariantDto(
    val id: String,
    val sku: String,
    val size: String,
    val stockQty: Int,
    val mediaUrls: List<String>,
    val pricing: PricingDto
)

data class ProductSummaryDto(
    val id: String,
    val name: String,
    val slug: String,
    val description: String,
    val metalType: String,
    val purity: String,
    val hallmarkCertNo: String,
    val occasion: String,
    val gemstoneType: String,
    val collectionTag: String,
    val rating: Double,
    val reviewCount: Int,
    val primaryImage: String,
    val displayPrice: Double,
    val grossWeightG: Double,
    val inStock: Boolean,
    val category: CategoryDto,
    val variants: List<VariantDto>
)

data class ProductsResponse(val items: List<ProductSummaryDto>)

data class RelatedProductDto(
    val id: String,
    val name: String,
    val slug: String,
    val primaryImage: String,
    val displayPrice: Double
)

data class ProductDetailResponse(
    val id: String,
    val name: String,
    val slug: String,
    val description: String,
    val metalType: String,
    val purity: String,
    val hallmarkCertNo: String,
    val hallmarkCenter: String,
    val collectionTag: String,
    val rating: Double,
    val reviewCount: Int,
    val category: CategoryDto,
    val highlights: List<String>,
    val specs: Map<String, String>,
    val variants: List<VariantDto>,
    val related: List<RelatedProductDto>
)

data class CartItemDto(
    val id: String,
    val variantId: String,
    val productId: String,
    val slug: String,
    val name: String,
    val sku: String,
    val size: String,
    val purity: String,
    val metalType: String,
    val stockQty: Int,
    val quantity: Int,
    val imageUrl: String,
    val unitSubtotal: Double,
    val lineSubtotal: Double
)

data class CartSummaryDto(
    val itemCount: Int,
    val subtotal: Double,
    val gstAmount: Double,
    val giftWrapAmount: Double,
    val discountAmount: Double,
    val appliedPromo: String?,
    val promoError: String?,
    val totalAmount: Double,
    val requiresPan: Boolean
)

data class CartResponse(val items: List<CartItemDto>, val summary: CartSummaryDto)

data class AddToCartRequest(val variantId: String, val quantity: Int = 1)
data class UpdateCartQtyRequest(val quantity: Int)

data class WishlistItemDto(
    val id: String,
    val productId: String,
    val slug: String,
    val name: String,
    val purity: String,
    val categoryName: String,
    val primaryImage: String,
    val displayPrice: Double,
    val variantId: String?
)

data class WishlistResponse(val items: List<WishlistItemDto>)
data class WishlistToggleRequest(val productId: String)

data class ServiceabilityResponse(
    val pincode: String,
    val serviceable: Boolean,
    val city: String,
    val state: String,
    val courierName: String,
    val estimatedDeliveryDate: String
)

data class AddressInput(
    val fullName: String,
    val phone: String,
    val line1: String,
    val line2: String? = null,
    val city: String,
    val state: String,
    val pincode: String,
    val isDefault: Boolean = true
)

data class PanKycRequest(val panNumber: String)

data class CheckoutInitiateRequest(
    val addressId: String? = null,
    val shippingAddress: AddressInput? = null,
    val promoCode: String? = null,
    val giftWrap: Boolean = true
)

data class CheckoutInitiateResponse(
    val orderId: String,
    val orderNumber: String,
    val razorpayOrderId: String,
    val amount: Double
)

data class CheckoutVerifyRequest(
    val orderId: String,
    val razorpayOrderId: String,
    val razorpayPaymentId: String,
    val sandboxConfirm: Boolean = true
)

data class CheckoutVerifyResponse(
    val verified: Boolean,
    val orderId: String,
    val orderNumber: String
)

data class CheckpointDto(
    val step: String,
    val date: String? = null,
    val sub: String? = null,
    val completed: Boolean = false,
    val active: Boolean = false
)

data class ShipmentDto(
    val awbCode: String?,
    val courierName: String?,
    val status: String,
    val statusDetail: String?,
    val estimatedDelivery: String?,
    val checkpoints: List<CheckpointDto>
)

data class OrderItemDto(
    val id: String,
    val variantId: String,
    val slug: String,
    val name: String,
    val sku: String,
    val quantity: Int,
    val imageUrl: String,
    val lineTotal: Double
)

data class OrderDto(
    val id: String,
    val orderNumber: String,
    val totalAmount: Double,
    val status: String,
    val createdAt: String,
    val items: List<OrderItemDto>,
    val shipment: ShipmentDto?
)

data class OrderCountsDto(
    val all: Int,
    val inTransit: Int,
    val delivered: Int,
    val cancelled: Int
)

data class OrdersResponse(val orders: List<OrderDto>, val counts: OrderCountsDto)

data class BespokeAppointmentRequest(
    val customerName: String,
    val customerPhone: String,
    val productId: String? = null,
    val preferredDate: String,
    val atelierCity: String,
    val notes: String? = null
)
