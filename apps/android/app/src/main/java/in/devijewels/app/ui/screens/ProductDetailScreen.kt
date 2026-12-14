package `in`.devijewels.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.delay
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import `in`.devijewels.app.data.ServiceabilityResponse
import `in`.devijewels.app.ui.DeviUiState
import `in`.devijewels.app.ui.components.DeviGoldButton
import `in`.devijewels.app.ui.components.formatInr
import `in`.devijewels.app.ui.theme.*

@Composable
fun ProductDetailScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onAddToCart: (variantId: String, qty: Int) -> Unit,
    onToggleWishlist: (productId: String) -> Unit,
    onCheckPincode: (String) -> Unit,
    onBookBespoke: (productId: String, city: String, date: String, notes: String) -> Unit,
    onOpenBag: () -> Unit
) {
    val product = state.selectedProduct
    if (product == null || product.variants.isEmpty()) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(IvoryBg),
            contentAlignment = Alignment.Center
        ) {
            CircularProgressIndicator(color = GoldPrimary)
        }
        return
    }

    val variant = product.variants.first()
    val pricing = variant.pricing
    val images = variant.mediaUrls.ifEmpty { listOf("/images/adora-choker-1.jpg") }
    val pagerState = rememberPagerState(pageCount = { images.size })
    val isSaved = state.wishlist.any { it.productId == product.id }

    var showBreakdown by remember { mutableStateOf(true) }
    var showHallmark by remember { mutableStateOf(false) }
    var showShipping by remember { mutableStateOf(false) }
    var pincode by remember { mutableStateOf("110003") }
    var show360Dialog by remember { mutableStateOf(false) }
    var spinDegrees by remember { mutableFloatStateOf(0f) }
    var showBespokeDialog by remember { mutableStateOf(false) }

    LaunchedEffect(images.size, show360Dialog, showBespokeDialog) {
        if (images.size > 1 && !show360Dialog && !showBespokeDialog) {
            while (true) {
                delay(3200L)
                if (!pagerState.isScrollInProgress) {
                    pagerState.animateScrollToPage((pagerState.currentPage + 1) % images.size)
                }
            }
        }
    }

    Scaffold(
        containerColor = IvoryBg,
        bottomBar = {
            // Sticky Bottom Bar matching video 00:02
            Surface(
                color = CardWhite,
                border = BorderStroke(1.dp, BorderSand)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                        .padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    IconButton(
                        onClick = { onToggleWishlist(product.id) },
                        modifier = Modifier
                            .size(46.dp)
                            .border(1.dp, BorderSand, RoundedCornerShape(10.dp))
                    ) {
                        Icon(
                            imageVector = if (isSaved) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                            contentDescription = "Save",
                            tint = if (isSaved) GoldDeep else InkText
                        )
                    }
                    IconButton(
                        onClick = onOpenBag,
                        modifier = Modifier
                            .size(46.dp)
                            .border(1.dp, BorderSand, RoundedCornerShape(10.dp))
                    ) {
                        Icon(Icons.Outlined.ShoppingCart, contentDescription = "Bag", tint = InkText)
                    }
                    DeviGoldButton(
                        text = if (variant.stockQty > 0) "Add to Bag →" else "Out of Stock",
                        enabled = variant.stockQty > 0,
                        onClick = { onAddToCart(variant.id, 1) },
                        modifier = Modifier.weight(1f)
                    )
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(bottom = 24.dp)
        ) {
            // Swipeable Image Pager matching video 00:02
            item {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(340.dp)
                        .background(VelvetMaroon)
                ) {
                    HorizontalPager(state = pagerState, modifier = Modifier.fillMaxSize()) { page ->
                        AsyncImage(
                            model = resolveImg(images[page]),
                            contentDescription = product.name,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize()
                        )
                    }

                    // Wishlist pill top-right
                    Box(
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .padding(14.dp)
                            .size(36.dp)
                            .clip(CircleShape)
                            .background(Color.White.copy(alpha = 0.9f))
                            .clickable { onToggleWishlist(product.id) },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(
                            imageVector = if (isSaved) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                            contentDescription = "Wishlist",
                            tint = if (isSaved) GoldDeep else InkText,
                            modifier = Modifier.size(18.dp)
                        )
                    }

                    // 360 View pill bottom-right
                    Surface(
                        shape = RoundedCornerShape(8.dp),
                        color = IvoryBg.copy(alpha = 0.95f),
                        border = BorderStroke(1.dp, BorderSand),
                        modifier = Modifier
                            .align(Alignment.BottomEnd)
                            .padding(12.dp)
                            .clickable { show360Dialog = true }
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            Text("360° View", fontSize = 11.5.sp, fontWeight = FontWeight.Medium)
                            Icon(Icons.Outlined.RotateRight, contentDescription = null, modifier = Modifier.size(14.dp))
                        }
                    }
                }

                // Gold Pagination Dots
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(vertical = 10.dp),
                    horizontalArrangement = Arrangement.Center
                ) {
                    repeat(images.size) { i ->
                        Box(
                            modifier = Modifier
                                .padding(horizontal = 4.dp)
                                .size(if (pagerState.currentPage == i) 8.dp else 6.dp)
                                .clip(CircleShape)
                                .background(if (pagerState.currentPage == i) GoldPrimary else BorderSand)
                        )
                    }
                }
            }

            // Product Metadata
            item {
                Column(
                    modifier = Modifier.padding(horizontal = 16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text(
                        text = "✦ ${product.collectionTag} ✦",
                        fontSize = 10.5.sp,
                        letterSpacing = 1.6.sp,
                        fontWeight = FontWeight.Bold,
                        color = GoldDeep
                    )
                    Text(
                        text = product.name,
                        fontFamily = FontFamily.Serif,
                        fontSize = 26.sp,
                        lineHeight = 30.sp,
                        fontWeight = FontWeight.Medium
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        repeat(5) {
                            Icon(
                                Icons.Filled.Star,
                                contentDescription = null,
                                tint = GoldPrimary,
                                modifier = Modifier.size(16.dp)
                            )
                        }
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "${product.rating} (${product.reviewCount} Reviews)",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = InkText
                        )
                    }

                    Text(
                        text = formatInr(pricing.subtotal),
                        fontSize = 26.sp,
                        fontWeight = FontWeight.Bold,
                        color = InkText
                    )
                    Text(
                        text = "Inclusive of all taxes. EMI available from ${formatInr(pricing.subtotal / 12)}/mo.",
                        fontSize = 12.sp,
                        color = MutedText
                    )

                    Text(
                        text = product.description,
                        fontSize = 13.5.sp,
                        lineHeight = 20.sp,
                        color = Color(0xFF3A3127)
                    )

                    // Outlined Bespoke Inquiry Button
                    OutlinedButton(
                        onClick = { showBespokeDialog = true },
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, Color(0xFFD4C3A3)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "Bespoke Bridal Inquiry / Customization",
                            fontSize = 13.sp,
                            color = InkText
                        )
                    }

                    // Dynamic Price Breakdown Accordion
                    AccordionCard(
                        title = "Product Specifications & Price Breakdown",
                        expanded = showBreakdown,
                        onToggle = { showBreakdown = !showBreakdown }
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            PriceLine("Alloy & Plating (${pricing.netWeightG}g ${product.purity} × ${formatInr(pricing.ratePerGram)}/g)", formatInr(pricing.metalValue))
                            PriceLine("Craftsmanship & Making", formatInr(pricing.makingCharges))
                            PriceLine("Faux Stone & Bead Setting", formatInr(pricing.stoneCharge))
                            HorizontalDivider(color = BorderSand)
                            PriceLine("Subtotal (Taxable Base)", formatInr(pricing.subtotal), bold = true)
                            PriceLine("Statutory GST (3% HSN 7117)", formatInr(pricing.gstAmount))
                        }
                    }

                    // Quality & Anti-Tarnish Accordion
                    AccordionCard(
                        title = "Anti-Tarnish & Quality Guarantee",
                        expanded = showHallmark,
                        onToggle = { showHallmark = !showHallmark }
                    ) {
                        Text(
                            text = "DEVI Quality Seal (${product.purity}) • Code: ${product.hallmarkCertNo}\n${product.hallmarkCenter}. Lead & nickel-free imitation jewellery with 15-day effortless exchange.",
                            fontSize = 12.5.sp,
                            color = MutedText
                        )
                    }

                    // Shipping & PIN Code Check Accordion
                    AccordionCard(
                        title = "Shipping, Returns & PIN Delivery Lookup",
                        expanded = showShipping,
                        onToggle = { showShipping = !showShipping }
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedTextField(
                                    value = pincode,
                                    onValueChange = { pincode = it },
                                    singleLine = true,
                                    label = { Text("6-digit PIN", fontSize = 11.sp) },
                                    modifier = Modifier.weight(1f)
                                )
                                Button(
                                    onClick = { onCheckPincode(pincode) },
                                    colors = ButtonDefaults.buttonColors(containerColor = GoldSoft, contentColor = GoldDeep)
                                ) {
                                    Text("Check", fontSize = 12.sp)
                                }
                            }
                            state.serviceability?.let { s: ServiceabilityResponse ->
                                Text(
                                    text = "✓ Deliverable to ${s.city} by ${s.estimatedDeliveryDate} (${s.courierName})",
                                    fontSize = 12.sp,
                                    color = EmeraldGreen,
                                    fontWeight = FontWeight.Medium
                                )
                            }
                        }
                    }
                }
            }
        }
    }

    if (show360Dialog) {
        AlertDialog(
            onDismissRequest = { show360Dialog = false },
            containerColor = IvoryBg,
            title = { Text("360° Interactive Atelier View", fontFamily = FontFamily.Serif) },
            text = {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    val frameIdx = (kotlin.math.abs((spinDegrees / 90f).toInt())) % images.size
                    AsyncImage(
                        model = resolveImg(images[frameIdx]),
                        contentDescription = "360 preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(220.dp)
                            .clip(RoundedCornerShape(12.dp))
                            .graphicsLayer { rotationY = spinDegrees }
                    )
                    Spacer(Modifier.height(10.dp))
                    Slider(
                        value = spinDegrees,
                        onValueChange = { spinDegrees = it },
                        valueRange = 0f..360f,
                        colors = SliderDefaults.colors(thumbColor = GoldPrimary, activeTrackColor = GoldPrimary)
                    )
                }
            },
            confirmButton = {
                TextButton(onClick = { show360Dialog = false }) { Text("Close", color = GoldDeep) }
            }
        )
    }

    if (showBespokeDialog) {
        var city by remember { mutableStateOf("Mumbai Flagship Atelier") }
        var date by remember { mutableStateOf("2026-12-20 03:00 PM") }
        var notes by remember { mutableStateOf("Customization for ${product.name}") }
        AlertDialog(
            onDismissRequest = { showBespokeDialog = false },
            containerColor = IvoryBg,
            title = { Text("Book Private Consultation", fontFamily = FontFamily.Serif) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = city, onValueChange = { city = it }, label = { Text("Atelier City") })
                    OutlinedTextField(value = date, onValueChange = { date = it }, label = { Text("Preferred Date & Time") })
                    OutlinedTextField(value = notes, onValueChange = { notes = it }, label = { Text("Notes") })
                }
            },
            confirmButton = {
                TextButton(onClick = {
                    onBookBespoke(product.id, city, date, notes)
                    showBespokeDialog = false
                }) { Text("Confirm Appointment", color = GoldDeep, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showBespokeDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun AccordionCard(
    title: String,
    expanded: Boolean,
    onToggle: () -> Unit,
    content: @Composable () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = CardWhite,
        border = BorderStroke(1.dp, BorderSand),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { onToggle() },
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(title, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = InkText)
                Icon(
                    imageVector = if (expanded) Icons.Outlined.Remove else Icons.Outlined.Add,
                    contentDescription = null,
                    tint = GoldDeep
                )
            }
            if (expanded) {
                Spacer(Modifier.height(10.dp))
                content()
            }
        }
    }
}

@Composable
private fun PriceLine(label: String, value: String, bold: Boolean = false) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Normal,
            color = if (bold) InkText else MutedText
        )
        Text(
            text = value,
            fontSize = 12.sp,
            fontWeight = if (bold) FontWeight.Bold else FontWeight.Medium,
            color = InkText
        )
    }
}
