package `in`.devijewels.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import `in`.devijewels.app.data.CheckoutInitiateResponse
import `in`.devijewels.app.ui.DeviUiState
import `in`.devijewels.app.ui.components.DeviGoldButton
import `in`.devijewels.app.ui.components.formatInr
import `in`.devijewels.app.ui.theme.*

@Composable
fun BagCheckoutScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onUpdateQty: (itemId: String, qty: Int) -> Unit,
    onSetBagOptions: (promo: String, giftWrap: Boolean) -> Unit,
    onInitiateCheckout: (addressId: String?, pan: String?, onReady: (CheckoutInitiateResponse) -> Unit) -> Unit,
    onVerifyPayment: (CheckoutInitiateResponse, onConfirmed: () -> Unit) -> Unit,
    onRequireLogin: () -> Unit,
    onExploreClick: () -> Unit,
    onTrackOrdersClick: () -> Unit
) {
    if (state.user == null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(IvoryBg)
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                text = "Your Shopping Bag",
                fontFamily = FontFamily.Serif,
                fontSize = 26.sp,
                fontWeight = FontWeight.Medium
            )
            Spacer(Modifier.height(8.dp))
            Text(
                text = "Sign in to sync your shopping bag across Web and Android.",
                fontSize = 13.sp,
                color = MutedText
            )
            Spacer(Modifier.height(16.dp))
            DeviGoldButton(text = "Sign In with OTP →", onClick = onRequireLogin)
        }
        return
    }

    var promoText by remember(state.activePromo) { mutableStateOf(state.activePromo) }
    var giftWrap by remember(state.giftWrap) { mutableStateOf(state.giftWrap) }
    var showDeliveryStep by remember { mutableStateOf(false) }
    var panInput by remember { mutableStateOf("") }
    var rzpOrder by remember { mutableStateOf<CheckoutInitiateResponse?>(null) }
    var orderConfirmed by remember { mutableStateOf<String?>(null) }

    if (orderConfirmed != null) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(IvoryBg)
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Icon(Icons.Outlined.CheckCircle, contentDescription = null, tint = GoldDeep, modifier = Modifier.size(64.dp))
            Spacer(Modifier.height(12.dp))
            Text("Order Confirmed", fontFamily = FontFamily.Serif, fontSize = 28.sp, fontWeight = FontWeight.Medium)
            Spacer(Modifier.height(6.dp))
            Text("Order $orderConfirmed is confirmed and queued for quality check & dispatch.", fontSize = 13.sp, color = MutedText)
            Spacer(Modifier.height(18.dp))
            DeviGoldButton(text = "Track Live Shipment →", onClick = {
                orderConfirmed = null
                onTrackOrdersClick()
            })
        }
        return
    }

    val cart = state.cart
    if (cart == null || cart.items.isEmpty()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(IvoryBg)
                .padding(24.dp),
            verticalArrangement = Arrangement.Center,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text("Your Bag is Empty", fontFamily = FontFamily.Serif, fontSize = 26.sp)
            Spacer(Modifier.height(8.dp))
            Text("Discover gold-plated Kundan, Faux Polki & American Diamond collections.", fontSize = 13.sp, color = MutedText)
            Spacer(Modifier.height(16.dp))
            DeviGoldButton(text = "Explore the Collection →", onClick = onExploreClick)
        }
        return
    }

    val summary = cart.summary

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text(
                text = "✦ YOUR SHOPPING BAG (${summary.itemCount} CREATIONS)",
                fontFamily = FontFamily.Serif,
                fontSize = 19.sp,
                fontWeight = FontWeight.SemiBold,
                color = InkText
            )
        }

        items(cart.items) { item ->
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = CardWhite,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    AsyncImage(
                        model = resolveImg(item.imageUrl),
                        contentDescription = item.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(84.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(CreamSurface)
                    )
                    Column(modifier = Modifier.weight(1f)) {
                        Text(item.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = InkText)
                        Text("${item.purity} Gold • ${item.size} • SKU: ${item.sku}", fontSize = 11.5.sp, color = MutedText)
                        Spacer(Modifier.height(6.dp))
                        Text(formatInr(item.lineSubtotal), fontSize = 15.sp, fontWeight = FontWeight.Bold, color = InkText)
                        Spacer(Modifier.height(8.dp))
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                border = BorderStroke(1.dp, BorderSand),
                                color = IvoryBg
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    IconButton(onClick = { onUpdateQty(item.id, item.quantity - 1) }, modifier = Modifier.size(30.dp)) {
                                        Icon(Icons.Outlined.Remove, contentDescription = "Decrease", modifier = Modifier.size(14.dp))
                                    }
                                    Text("${item.quantity}", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 6.dp))
                                    IconButton(onClick = { onUpdateQty(item.id, item.quantity + 1) }, modifier = Modifier.size(30.dp)) {
                                        Icon(Icons.Outlined.Add, contentDescription = "Increase", modifier = Modifier.size(14.dp))
                                    }
                                }
                            }
                            Text(
                                text = "Remove",
                                fontSize = 12.sp,
                                color = MutedText,
                                modifier = Modifier.clickable { onUpdateQty(item.id, 0) }
                            )
                        }
                    }
                }
            }
        }

        // Gift Wrapping Toggle
        item {
            Surface(
                shape = RoundedCornerShape(10.dp),
                color = CreamSurface,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        giftWrap = !giftWrap
                        onSetBagOptions(promoText, giftWrap)
                    }
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Checkbox(
                        checked = giftWrap,
                        onCheckedChange = {
                            giftWrap = it
                            onSetBagOptions(promoText, giftWrap)
                        },
                        colors = CheckboxDefaults.colors(checkedColor = GoldPrimary)
                    )
                    Text(
                        text = "Add signature luxury velvet box & handwritten gift note (+₹150)",
                        fontSize = 12.sp,
                        color = InkText
                    )
                }
            }
        }

        // Order Summary Card matching mobile video 00:03
        item {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = CreamSurface,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Order Summary", fontFamily = FontFamily.Serif, fontSize = 20.sp, fontWeight = FontWeight.Medium)

                    SummaryRow("Subtotal (${summary.itemCount} items)", formatInr(summary.subtotal))
                    SummaryRow("Insured Shipping", "Complimentary")
                    SummaryRow("Estimated GST (3%)", formatInr(summary.gstAmount))
                    if (summary.giftWrapAmount > 0) {
                        SummaryRow("Gift Wrapping", formatInr(summary.giftWrapAmount))
                    }
                    if (summary.appliedPromo != null) {
                        SummaryRow("Promo (${summary.appliedPromo})", "-${formatInr(summary.discountAmount)}", highlight = true)
                    }

                    HorizontalDivider(color = BorderSand)

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Total", fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        Text(formatInr(summary.totalAmount), fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = promoText,
                            onValueChange = { promoText = it.uppercase() },
                            singleLine = true,
                            placeholder = { Text("Promo Code", fontSize = 12.sp) },
                            modifier = Modifier.weight(1f),
                            colors = OutlinedTextFieldDefaults.colors(focusedContainerColor = CardWhite, unfocusedContainerColor = CardWhite)
                        )
                        Button(
                            onClick = { onSetBagOptions(promoText, giftWrap) },
                            colors = ButtonDefaults.buttonColors(containerColor = GoldSoft, contentColor = GoldDeep)
                        ) {
                            Text(if (summary.appliedPromo == promoText) "Applied ✓" else "Apply", fontSize = 12.sp)
                        }
                    }

                    if (summary.requiresPan && !state.user.panVerified) {
                        OutlinedTextField(
                            value = panInput,
                            onValueChange = { panInput = it.uppercase() },
                            singleLine = true,
                            label = { Text("Mandatory PAN (Orders ≥ ₹2,00,000)", fontSize = 11.sp) },
                            placeholder = { Text("ABCDE1234F") },
                            modifier = Modifier.fillMaxWidth(),
                            colors = OutlinedTextFieldDefaults.colors(focusedContainerColor = CardWhite, unfocusedContainerColor = CardWhite)
                        )
                    }

                    Spacer(Modifier.height(4.dp))

                    DeviGoldButton(
                        text = "Proceed to Secure Checkout →",
                        onClick = {
                            val defaultAddrId = state.user.addresses.firstOrNull()?.id
                            onInitiateCheckout(defaultAddrId, panInput.ifBlank { null }) { init ->
                                rzpOrder = init
                            }
                        },
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }

    // Razorpay Mobile Payment Sheet
    rzpOrder?.let { ord ->
        AlertDialog(
            onDismissRequest = { rzpOrder = null },
            containerColor = CardWhite,
            title = {
                Column {
                    Text("RAZORPAY SECURE PAY", fontSize = 10.sp, letterSpacing = 1.5.sp, color = GoldDeep, fontWeight = FontWeight.Bold)
                    Text("DEVI Imitation Atelier", fontFamily = FontFamily.Serif, fontSize = 22.sp)
                }
            },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Order ${ord.orderNumber} • Price Locked for 15 mins", fontSize = 12.sp, color = MutedText)
                    Surface(color = IvoryBg, shape = RoundedCornerShape(8.dp), border = BorderStroke(1.dp, BorderSand)) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(12.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Payable Total", fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            Text(formatInr(ord.amount), fontSize = 16.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                    Text("UPI / Cards / NetBanking • HMAC-SHA256 Verified", fontSize = 11.5.sp, color = EmeraldGreen)
                }
            },
            confirmButton = {
                DeviGoldButton(
                    text = "Pay ${formatInr(ord.amount)} →",
                    onClick = {
                        onVerifyPayment(ord) {
                            rzpOrder = null
                            orderConfirmed = ord.orderNumber
                        }
                    }
                )
            },
            dismissButton = {
                TextButton(onClick = { rzpOrder = null }) { Text("Cancel", color = MutedText) }
            }
        )
    }
}

@Composable
private fun SummaryRow(label: String, value: String, highlight: Boolean = false) {
    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        Text(label, fontSize = 12.5.sp, color = if (highlight) GoldDeep else MutedText)
        Text(value, fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = if (highlight) GoldDeep else InkText)
    }
}
