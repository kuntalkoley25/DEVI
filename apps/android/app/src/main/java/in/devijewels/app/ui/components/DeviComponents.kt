package `in`.devijewels.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import `in`.devijewels.app.ui.theme.*
import java.text.NumberFormat
import java.util.Locale
import kotlin.math.roundToLong

fun formatInr(amount: Double): String {
    val nf = NumberFormat.getNumberInstance(Locale("en", "IN"))
    return "₹${nf.format(amount.roundToLong())}"
}

@Composable
fun DeviTopAppBar(
    cartCount: Int,
    onSearchClick: () -> Unit,
    onWishlistClick: () -> Unit,
    onBagClick: () -> Unit,
    onAccountClick: () -> Unit,
    onBackClick: (() -> Unit)? = null,
    titleOverride: String? = null
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(IvoryBg)
            .statusBarsPadding()
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(60.dp)
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (onBackClick != null) {
                    IconButton(onClick = onBackClick) {
                        Icon(Icons.Outlined.ArrowBack, contentDescription = "Back", tint = InkText)
                    }
                } else {
                    IconButton(onClick = onSearchClick) {
                        Icon(Icons.Outlined.Search, contentDescription = "Search", tint = InkText)
                    }
                }
            }

            if (titleOverride != null) {
                Text(
                    text = titleOverride,
                    fontFamily = FontFamily.Serif,
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Medium,
                    color = InkText
                )
            } else {
                Text(
                    text = "DEVI",
                    fontFamily = FontFamily.Serif,
                    fontSize = 24.sp,
                    letterSpacing = 5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = GoldDeep
                )
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onAccountClick) {
                    Icon(Icons.Outlined.Person, contentDescription = "Account", tint = InkText)
                }
                IconButton(onClick = onWishlistClick) {
                    Icon(Icons.Outlined.FavoriteBorder, contentDescription = "Wishlist", tint = InkText)
                }
                Box(modifier = Modifier.clickable { onBagClick() }.padding(6.dp)) {
                    Icon(Icons.Outlined.ShoppingBag, contentDescription = "Bag", tint = InkText)
                    if (cartCount > 0) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .offset(x = 6.dp, y = (-4).dp)
                                .size(17.dp)
                                .clip(CircleShape)
                                .background(GoldPrimary),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "$cartCount",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = InkText
                            )
                        }
                    }
                }
            }
        }
        HorizontalDivider(color = BorderSand, thickness = 1.dp)
    }
}

@Composable
fun DeviGoldButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(10.dp))
            .background(
                Brush.verticalGradient(
                    colors = if (enabled) listOf(Color(0xFFD3B26E), Color(0xFFBA9249))
                    else listOf(Color(0xFFDAD3C5), Color(0xFFCBC3B3))
                )
            )
            .border(1.dp, if (enabled) Color(0xFFB0893E) else Color(0xFFBDB5A5), RoundedCornerShape(10.dp))
            .clickable(enabled = enabled) { onClick() }
            .padding(horizontal = 18.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            fontSize = 13.5.sp,
            fontWeight = FontWeight.SemiBold,
            color = InkText
        )
    }
}

@Composable
fun DeviBottomBar(
    currentRoute: String,
    cartCount: Int,
    onNavigate: (String) -> Unit
) {
    NavigationBar(
        containerColor = CardWhite,
        tonalElevation = 0.dp,
        modifier = Modifier.border(BorderStroke(1.dp, BorderSand))
    ) {
        val items = listOf(
            Triple("home", "Home", Icons.Outlined.Home),
            Triple("shop", "Shop", Icons.Outlined.Storefront),
            Triple("wishlist", "Wishlist", Icons.Outlined.FavoriteBorder),
            Triple("bag", if (cartCount > 0) "Bag ($cartCount)" else "Bag", Icons.Outlined.ShoppingBag),
            Triple("account", "Account", Icons.Outlined.Person)
        )
        items.forEach { (route, label, icon) ->
            val selected = currentRoute == route
            NavigationBarItem(
                selected = selected,
                onClick = { onNavigate(route) },
                icon = {
                    Icon(
                        imageVector = icon,
                        contentDescription = label,
                        tint = if (selected) GoldDeep else MutedText
                    )
                },
                label = {
                    Text(
                        text = label,
                        fontSize = 11.sp,
                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                        color = if (selected) GoldDeep else MutedText
                    )
                },
                colors = NavigationBarItemDefaults.colors(
                    indicatorColor = GoldSoft
                )
            )
        }
    }
}
