package `in`.devijewels.app.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import `in`.devijewels.app.ui.DeviUiState
import `in`.devijewels.app.ui.components.DeviGoldButton
import `in`.devijewels.app.ui.components.formatInr
import `in`.devijewels.app.ui.theme.*

@Composable
fun AccountDashboardScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onOpenOrders: () -> Unit,
    onOpenWishlist: () -> Unit,
    onOpenLogin: () -> Unit,
    onLogout: () -> Unit,
    onUpdateServerUrl: (String) -> Unit
) {
    val user = state.user
    if (user == null) {
        LoginScreen(state = state, onSendOtp = { _, _ -> }, onVerifyOtp = { _, _ -> }, onGoToLogin = onOpenLogin)
        return
    }

    val activeOrder = state.orders.firstOrNull { it.status in listOf("shipped", "paid", "pending") }
        ?: state.orders.firstOrNull()
    var showServerDialog by remember { mutableStateOf(false) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Member Profile Card matching video 00:05
        item {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = CardWhite,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(18.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    AsyncImage(
                        model = resolveImg(user.avatarUrl ?: "/images/avatar-priya.jpg"),
                        contentDescription = user.name,
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(76.dp)
                            .clip(CircleShape)
                            .border(2.dp, GoldPrimary, CircleShape)
                    )
                    Spacer(Modifier.height(10.dp))
                    Text(user.name, fontFamily = FontFamily.Serif, fontSize = 22.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(4.dp))
                    Surface(shape = RoundedCornerShape(20.dp), color = GoldSoft, border = BorderStroke(1.dp, Color(0xFFE6D4AC))) {
                        Text(
                            text = "✦ DEVI ELITE MEMBER ✦",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = 1.sp,
                            color = GoldDeep,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp)
                        )
                    }
                    Spacer(Modifier.height(4.dp))
                    Text("${user.tier} • Member since ${user.memberSince}", fontSize = 12.sp, color = MutedText)

                    Spacer(Modifier.height(16.dp))

                    // 3 KPI tiles
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        StatTile("Total Orders", "${user.stats.totalOrders}", Modifier.weight(1f))
                        StatTile("Active Orders", "${user.stats.activeOrders} In Transit", Modifier.weight(1f))
                        StatTile("Rewards", "${user.rewardPoints} pts", Modifier.weight(1f))
                    }
                }
            }
        }

        // Active Order Card
        if (activeOrder != null) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = CardWhite,
                    border = BorderStroke(1.dp, BorderSand),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                            Text("Active Order — ${activeOrder.orderNumber}", fontSize = 14.5.sp, fontWeight = FontWeight.Bold)
                            Text("Est: ${activeOrder.shipment?.estimatedDelivery ?: "Dec 16"}", fontSize = 11.5.sp, color = MutedText)
                        }
                        activeOrder.items.firstOrNull()?.let { item ->
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                AsyncImage(
                                    model = resolveImg(item.imageUrl),
                                    contentDescription = item.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.size(54.dp).clip(RoundedCornerShape(8.dp))
                                )
                                Column {
                                    Text(item.name, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold)
                                    Text("${activeOrder.items.size} item • ${formatInr(activeOrder.totalAmount)}", fontSize = 12.sp, color = MutedText)
                                }
                            }
                        }
                        OutlinedButton(
                            onClick = onOpenOrders,
                            shape = RoundedCornerShape(8.dp),
                            border = BorderStroke(1.dp, GoldPrimary),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("Track Shipment →", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = GoldDeep)
                        }
                    }
                }
            }
        }

        // Quick Action Menu
        item {
            Surface(
                shape = RoundedCornerShape(14.dp),
                color = CardWhite,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(8.dp)) {
                    AccountMenuRow(Icons.Outlined.LocalShipping, "Orders & Tracking (${state.orderCounts.all})", onOpenOrders)
                    HorizontalDivider(color = BorderSand)
                    AccountMenuRow(Icons.Outlined.FavoriteBorder, "Saved Wishlist (${state.wishlist.size} items)", onOpenWishlist)
                    HorizontalDivider(color = BorderSand)
                    AccountMenuRow(Icons.Outlined.SettingsEthernet, "API Sync Endpoint Settings") { showServerDialog = true }
                    HorizontalDivider(color = BorderSand)
                    AccountMenuRow(Icons.Outlined.Logout, "Log Out", onLogout)
                }
            }
        }
    }

    if (showServerDialog) {
        var urlText by remember { mutableStateOf("http://10.0.2.2:4000") }
        AlertDialog(
            onDismissRequest = { showServerDialog = false },
            containerColor = IvoryBg,
            title = { Text("Shared Backend URL", fontFamily = FontFamily.Serif) },
            text = {
                OutlinedTextField(
                    value = urlText,
                    onValueChange = { urlText = it },
                    label = { Text("API Base URL (10.0.2.2 for Emulator)") }
                )
            },
            confirmButton = {
                TextButton(onClick = {
                    onUpdateServerUrl(urlText)
                    showServerDialog = false
                }) { Text("Save & Sync", color = GoldDeep, fontWeight = FontWeight.Bold) }
            },
            dismissButton = {
                TextButton(onClick = { showServerDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun StatTile(label: String, value: String, modifier: Modifier = Modifier) {
    Surface(
        shape = RoundedCornerShape(10.dp),
        color = IvoryBg,
        border = BorderStroke(1.dp, BorderSand),
        modifier = modifier
    ) {
        Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(label, fontSize = 10.5.sp, color = MutedText)
            Spacer(Modifier.height(2.dp))
            Text(value, fontSize = 13.sp, fontWeight = FontWeight.Bold, color = InkText)
        }
    }
}

@Composable
private fun AccountMenuRow(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onClick() }
            .padding(horizontal = 12.dp, vertical = 14.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(icon, contentDescription = null, tint = GoldDeep, modifier = Modifier.size(20.dp))
            Text(label, fontSize = 13.5.sp, fontWeight = FontWeight.Medium, color = InkText)
        }
        Icon(Icons.Outlined.ChevronRight, contentDescription = null, tint = MutedText)
    }
}

@Composable
fun OrdersTrackingScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onFilterOrders: (status: String, search: String?) -> Unit,
    onDownloadInvoice: (android.content.Context, orderId: String, orderNumber: String) -> Unit
) {
    val context = LocalContext.current
    var selectedTab by remember { mutableStateOf("all") }
    var search by remember { mutableStateOf("") }

    val featured = state.orders.firstOrNull { it.status in listOf("shipped", "paid", "pending") }
    val others = if (featured != null) state.orders.filter { it.id != featured.id } else state.orders

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("Orders & Tracking", fontFamily = FontFamily.Serif, fontSize = 26.sp, fontWeight = FontWeight.Medium)
            Text("Track active shipments & download GST invoices.", fontSize = 12.5.sp, color = MutedText)
        }

        // Featured In-Transit Shipment Card matching video 00:06 & Screenshot 1
        if (featured != null) {
            item {
                Surface(
                    shape = RoundedCornerShape(14.dp),
                    color = CardWhite,
                    border = BorderStroke(1.dp, BorderSand),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        Text(
                            text = "IN TRANSIT — ORDER ${featured.orderNumber}",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = InkText
                        )
                        Text(
                            text = "${featured.shipment?.courierName ?: "BlueDart Air"} • AWB: ${featured.shipment?.awbCode ?: "BD904812231IN"} • Est: ${featured.shipment?.estimatedDelivery ?: "Dec 16, 2026"}",
                            fontSize = 11.5.sp,
                            color = MutedText
                        )

                        featured.items.firstOrNull()?.let { item ->
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                AsyncImage(
                                    model = resolveImg(item.imageUrl),
                                    contentDescription = item.name,
                                    contentScale = ContentScale.Crop,
                                    modifier = Modifier.size(62.dp).clip(RoundedCornerShape(8.dp))
                                )
                                Column {
                                    Text(item.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                                    Text("${featured.items.size} Item • ${formatInr(featured.totalAmount)}", fontSize = 12.sp, color = MutedText)
                                }
                            }
                        }

                        // Milestone Checkpoints
                        val checkpoints = featured.shipment?.checkpoints?.take(4).orEmpty()
                        if (checkpoints.isNotEmpty()) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                checkpoints.forEach { cp ->
                                    Column(
                                        horizontalAlignment = Alignment.CenterHorizontally,
                                        modifier = Modifier.weight(1f)
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(22.dp)
                                                .clip(CircleShape)
                                                .background(
                                                    if (cp.completed) GoldPrimary
                                                    else if (cp.active) GoldSoft
                                                    else Color.White
                                                )
                                                .border(1.dp, GoldPrimary, CircleShape),
                                            contentAlignment = Alignment.Center
                                        ) {
                                            if (cp.completed) {
                                                Icon(Icons.Filled.Check, contentDescription = null, tint = Color.White, modifier = Modifier.size(13.dp))
                                            }
                                        }
                                        Spacer(Modifier.height(4.dp))
                                        Text(cp.step, fontSize = 10.sp, lineHeight = 12.sp, color = InkText)
                                    }
                                }
                            }
                        }

                        Surface(shape = RoundedCornerShape(8.dp), color = GoldSoft, border = BorderStroke(1.dp, Color(0xFFE6D4AC))) {
                            Text(
                                text = "● Current Status: ${featured.shipment?.statusDetail ?: "Shipment left Mumbai Hub, en route to Delhi Gateway"}",
                                fontSize = 11.5.sp,
                                color = InkText,
                                modifier = Modifier.padding(10.dp)
                            )
                        }

                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            DeviGoldButton(
                                text = "Download Invoice",
                                onClick = { onDownloadInvoice(context, featured.id, featured.orderNumber) },
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                }
            }
        }

        // Filter Chips
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    "all" to "All (${state.orderCounts.all})",
                    "in_transit" to "In Transit (${state.orderCounts.inTransit})",
                    "delivered" to "Delivered (${state.orderCounts.delivered})"
                ).forEach { (key, label) ->
                    FilterChip(
                        selected = selectedTab == key,
                        onClick = {
                            selectedTab = key
                            onFilterOrders(key, search)
                        },
                        label = { Text(label, fontSize = 11.5.sp) },
                        colors = FilterChipDefaults.filterChipColors(selectedContainerColor = GoldSoft, selectedLabelColor = GoldDeep)
                    )
                }
            }
        }

        items(others) { ord ->
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = CardWhite,
                border = BorderStroke(1.dp, BorderSand),
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                        Text("Order ${ord.orderNumber} • ${formatInr(ord.totalAmount)}", fontSize = 13.5.sp, fontWeight = FontWeight.Bold)
                        Surface(shape = RoundedCornerShape(12.dp), color = GoldSoft) {
                            Text(
                                text = ord.shipment?.status ?: ord.status,
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = GoldDeep,
                                modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }
                    ord.items.firstOrNull()?.let { item ->
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically) {
                            AsyncImage(
                                model = resolveImg(item.imageUrl),
                                contentDescription = item.name,
                                contentScale = ContentScale.Crop,
                                modifier = Modifier.size(48.dp).clip(RoundedCornerShape(8.dp))
                            )
                            Text(item.name, fontSize = 13.sp, modifier = Modifier.weight(1f))
                            OutlinedButton(onClick = { onDownloadInvoice(context, ord.id, ord.orderNumber) }) {
                                Text("Invoice", fontSize = 11.5.sp, color = GoldDeep)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun WishlistScreen(
    state: DeviUiState,
    resolveImg: (String?) -> String,
    onProductClick: (String) -> Unit,
    onMoveToBag: (variantId: String, productId: String) -> Unit,
    onRemove: (productId: String) -> Unit
) {
    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            Text("Saved Wishlist (${state.wishlist.size})", fontFamily = FontFamily.Serif, fontSize = 26.sp, fontWeight = FontWeight.Medium)
        }
        if (state.wishlist.isEmpty()) {
            item {
                Text("No saved items yet. Tap ♥ on any creation to sync it here.", fontSize = 13.sp, color = MutedText)
            }
        } else {
            items(state.wishlist) { w ->
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = CardWhite,
                    border = BorderStroke(1.dp, BorderSand),
                    modifier = Modifier.fillMaxWidth().clickable { onProductClick(w.slug) }
                ) {
                    Row(modifier = Modifier.padding(12.dp), horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                        AsyncImage(
                            model = resolveImg(w.primaryImage),
                            contentDescription = w.name,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.size(72.dp).clip(RoundedCornerShape(8.dp))
                        )
                        Column(modifier = Modifier.weight(1f)) {
                            Text(w.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                            Text("${w.categoryName} • ${w.purity}", fontSize = 11.5.sp, color = MutedText)
                            Text(formatInr(w.displayPrice), fontSize = 14.5.sp, fontWeight = FontWeight.Bold)
                            Spacer(Modifier.height(6.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                DeviGoldButton(
                                    text = "Move to Bag",
                                    onClick = { w.variantId?.let { vid -> onMoveToBag(vid, w.productId) } }
                                )
                                IconButton(onClick = { onRemove(w.productId) }) {
                                    Icon(Icons.Outlined.DeleteOutline, contentDescription = "Remove", tint = MutedText)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun LoginScreen(
    state: DeviUiState,
    onSendOtp: (String, () -> Unit) -> Unit,
    onVerifyOtp: (String, String) -> Unit,
    onPasswordLogin: (String, String) -> Unit = { _, _ -> },
    onRegister: (name: String, phone: String, email: String?, password: String) -> Unit = { _, _, _, _ -> },
    onGoToLogin: (() -> Unit)? = null
) {
    var isRegister by remember { mutableStateOf(false) }
    var fullName by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var otp by remember { mutableStateOf("") }
    var otpSent by remember { mutableStateOf(false) }
    var useOtp by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(IvoryBg)
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Surface(
            shape = RoundedCornerShape(16.dp),
            color = CardWhite,
            border = BorderStroke(1.dp, BorderSand),
            modifier = Modifier.fillMaxWidth()
        ) {
            Column(modifier = Modifier.padding(22.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("✦ DEVI ATELIER ACCESS ✦", fontSize = 10.5.sp, letterSpacing = 1.6.sp, fontWeight = FontWeight.Bold, color = GoldDeep)
                Text(
                    text = if (isRegister) "Create Your Account" else "Sign In to DEVI",
                    fontFamily = FontFamily.Serif,
                    fontSize = 26.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = if (isRegister) "Every new user creates a personal DEVI account synced across Web & Android."
                    else "Sign in to your account. New users must create a new account first.",
                    fontSize = 12.5.sp,
                    color = MutedText
                )

                state.error?.let {
                    Text(it, fontSize = 12.sp, color = Color(0xFFB3261E))
                }

                if (onGoToLogin == null) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        FilterChip(
                            selected = !isRegister,
                            onClick = { isRegister = false },
                            label = { Text("Sign In", fontSize = 12.sp) }
                        )
                        FilterChip(
                            selected = isRegister,
                            onClick = { isRegister = true },
                            label = { Text("Create Account", fontSize = 12.sp) }
                        )
                    }

                    if (isRegister) {
                        OutlinedTextField(
                            value = fullName,
                            onValueChange = { fullName = it },
                            label = { Text("Full Name") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = phone,
                            onValueChange = { phone = it },
                            label = { Text("10-Digit Mobile Number") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Email (Optional)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("Create Password (min 6 chars)") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        DeviGoldButton(
                            text = "Create Account →",
                            onClick = { onRegister(fullName, phone, email.ifBlank { null }, password) },
                            modifier = Modifier.fillMaxWidth()
                        )
                    } else {
                        OutlinedTextField(
                            value = phone,
                            onValueChange = { phone = it },
                            label = { Text("Registered Mobile or Email") },
                            singleLine = true,
                            modifier = Modifier.fillMaxWidth()
                        )
                        if (!useOtp) {
                            OutlinedTextField(
                                value = password,
                                onValueChange = { password = it },
                                label = { Text("Password") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            DeviGoldButton(
                                text = "Sign In →",
                                onClick = { onPasswordLogin(phone, password) },
                                modifier = Modifier.fillMaxWidth()
                            )
                        } else {
                            if (otpSent) {
                                OutlinedTextField(
                                    value = otp,
                                    onValueChange = { otp = it },
                                    label = { Text("Verification OTP") },
                                    singleLine = true,
                                    modifier = Modifier.fillMaxWidth()
                                )
                            }
                            DeviGoldButton(
                                text = if (otpSent) "Verify & Sign In →" else "Send OTP →",
                                onClick = {
                                    if (!otpSent) onSendOtp(phone) { otpSent = true }
                                    else onVerifyOtp(phone, otp)
                                },
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        TextButton(
                            onClick = {
                                useOtp = !useOtp
                                otpSent = false
                            },
                            modifier = Modifier.align(Alignment.End)
                        ) {
                            Text(
                                text = if (useOtp) "Use Password Instead" else "Use OTP Instead",
                                fontSize = 12.sp,
                                color = GoldDeep
                            )
                        }
                    }
                } else {
                    DeviGoldButton(text = "Sign In or Create Account →", onClick = onGoToLogin, modifier = Modifier.fillMaxWidth())
                }
            }
        }
    }
}
